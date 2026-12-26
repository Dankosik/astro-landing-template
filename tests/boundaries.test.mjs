import assert from 'node:assert/strict';
import { globSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { test } from 'node:test';
import { parse } from '@astrojs/compiler-rs';
import ts from 'typescript';

function imports(file) {
  let source = readFileSync(file, 'utf8');
  if (file.endsWith('.astro')) {
    const program = parse(source).ast.frontmatter?.program;
    if (!program) return [];
    source = source.slice(program.start, program.end);
  }
  const specifiers = [];
  function visit(node) {
    if (node.moduleSpecifier) specifiers.push(node.moduleSpecifier.text);
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const [target] = node.arguments;
      if (target && ts.isStringLiteralLike(target)) specifiers.push(target.text);
    }
    ts.forEachChild(node, visit);
  }
  visit(ts.createSourceFile(file, source, ts.ScriptTarget.Latest));
  return specifiers;
}

// Let TypeScript resolve paths to Astro components and assets using its .ts probe.
const host = {
  ...ts.sys,
  fileExists: file =>
    ts.sys.fileExists(file) || (file.endsWith('.ts') && ts.sys.fileExists(file.slice(0, -3))),
};

function violations(root) {
  const { options } = ts.getParsedCommandLineOfConfigFile(
    join(root, 'tsconfig.json'),
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: error =>
        assert.fail(ts.flattenDiagnosticMessageText(error.messageText, '\n')),
    },
  );
  const failures = [];
  const assembly = 'src/platform/assembly/';
  for (const file of globSync('src/platform/**/*.{astro,ts,mts,tsx,js,mjs,jsx}', { cwd: root })) {
    const importer = join(root, file);
    const from = file.split(sep).join('/');
    for (const specifier of imports(importer)) {
      const { resolvedModule } = ts.resolveModuleName(specifier, importer, options, host);
      if (!resolvedModule || resolvedModule.isExternalLibraryImport) continue;
      const path = resolvedModule.resolvedFileName;
      const to = relative(root, ts.sys.fileExists(path) ? path : path.slice(0, -3))
        .split(sep)
        .join('/');
      if (!to.startsWith('src/platform/') || (!from.startsWith(assembly) && to.startsWith(assembly))) {
        failures.push(`${from} -> ${to}`);
      }
    }
  }
  return failures.sort();
}

test('platform modules depend only on their own layer, capabilities and packages', () => {
  assert.deepEqual(violations(process.cwd()), []);
});

test('check real imports and re-exports while allowing product composition and props', t => {
  const root = mkdtempSync(join(tmpdir(), 'platform-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function write(file, source) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), source);
  }
  write('tsconfig.json', JSON.stringify({ compilerOptions: { paths: { '@/*': ['./src/*'] } } }));
  write('src/shop/offer.ts', 'export const title = "Sale";');
  write('src/shop/brand.css', 'p { color: red; }');
  write(
    'src/shop/Store.astro',
    `---
    import Page from '@/platform/assembly/Page.astro';
    import { title } from './offer';
    import '@/platform/seo/meta';
    ---
    <Page title={title} />`,
  );
  write(
    'src/platform/assembly/Page.astro',
    `---
    import { title } from './data';
    import '@/shop/brand.css';
    ---
    <p>{title}</p>`,
  );
  write('src/platform/assembly/data.ts', "export { title } from '../../shop/offer';");
  write('src/platform/seo/meta.ts', "import '@/platform/assembly/Page.astro';");
  assert.deepEqual(violations(root), [
    'src/platform/assembly/Page.astro -> src/shop/brand.css',
    'src/platform/assembly/data.ts -> src/shop/offer.ts',
    'src/platform/seo/meta.ts -> src/platform/assembly/Page.astro',
  ]);

  write('src/platform/seo/meta.ts', 'export type Meta = { title: string };');
  write('src/platform/assembly/data.ts', "export type { Meta } from '../seo/meta';");
  write(
    'src/platform/assembly/Page.astro',
    `---
    import type { Meta as Props } from './data';
    // import '@/shop/offer';
    // import('@/shop/offer');
    const { title } = Astro.props;
    const load = (path: string) => import(path);
    ---
    <p>{title}</p>
    <script>void import('@/shop/offer');</script>
    <pre>import '@/shop/offer'; import('@/shop/offer');</pre>`,
  );
  assert.deepEqual(violations(root), []);

  function writeLazyImports(page, loader, adapter) {
    write('src/platform/assembly/Page.astro', `---\nconst load = () => import('${page}');\n---\n<p />`);
    write('src/platform/seo/load.ts', `export function load() { return import('${loader}'); }`);
    write('src/platform/seo/adapter.js', `export const load = () => import(\`${adapter}\`);`);
  }
  writeLazyImports('@/shop/offer', '../assembly/data', '../../shop/offer');
  assert.deepEqual(violations(root), [
    'src/platform/assembly/Page.astro -> src/shop/offer.ts',
    'src/platform/seo/adapter.js -> src/shop/offer.ts',
    'src/platform/seo/load.ts -> src/platform/assembly/data.ts',
  ]);
  writeLazyImports('@/platform/assembly/data', './adapter.js', './meta');
  assert.deepEqual(violations(root), []);
});
