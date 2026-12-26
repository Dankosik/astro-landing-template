import assert from 'node:assert/strict';
import { hash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

interface Chunk {
  url: string;
  entry: string | null;
  sources: string[];
  digest: string;
}

export function moduleReport(build: string) {
  const chunks = JSON.parse(readFileSync(`${build}.modules.json`, 'utf8')) as Chunk[];
  return new Map(chunks.map(chunk => [chunk.url, chunk]));
}

export function modulePath(build: string, source: string) {
  const chunks = [...moduleReport(build).values()].filter(chunk => chunk.sources.includes(source));
  assert.equal(chunks.length, 1, `${build} expected one chunk containing ${source}`);
  const [chunk] = chunks;
  assert.ok(chunk);
  return chunk.url;
}

export function verifyModule(chunk: Chunk | undefined, url: string, bytes: string | Buffer) {
  assert.ok(chunk, `Unreported client module ${url}`);
  assert.equal(hash('sha256', bytes), chunk.digest, `Module differs from build report: ${url}`);
  return chunk;
}

// Follow the imports actually shipped. This also covers re-exports and rejects
// computed targets, which a bundler's dependency list can omit.
export function moduleImports(code: string) {
  const file = ts.createSourceFile('module.js', code, ts.ScriptTarget.Latest);
  const imports: string[] = [];
  const lazy: string[] = [];
  function visit(node: ts.Node) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteralLike(node.moduleSpecifier)
    ) {
      imports.push(node.moduleSpecifier.text);
    }
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const target = node.arguments[0];
      if (!target || !ts.isStringLiteralLike(target)) throw new Error('Expected a local module URL');
      lazy.push(target.text);
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return { imports, lazy };
}

// Compare the union of contributing sources, independent of chunk boundaries.
export function checkSources(chunks: Chunk[], expected: string[], label: string, hasLazyImports = false) {
  const actual = new Set(
    chunks.flatMap(chunk => (chunk.entry ? [chunk.entry, ...chunk.sources] : chunk.sources)),
  );
  // Vite may add its virtual preload helper to a dynamic import.
  if (hasLazyImports) actual.delete('\0vite/preload-helper.js');
  assert.deepEqual(
    [...actual].sort(),
    [...new Set(expected)].sort(),
    `${label} expected sources [${expected}], found [${[...actual]}]`,
  );
}
