import ts from 'typescript';

// Inspect the built-in behaviors independently of filenames, translations and hashes.
// The product journeys still exercise the behavior behind each observed module.
export function inspectModule(code: string) {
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
  function role() {
    if (code.includes('showModal')) return 'dialog';
    if (code.includes('AbortSignal.timeout') && code.includes('button[type="submit"]')) return 'form';
    if (code.includes('#accept-all')) return 'consent';
    if (imports.length === 1 && file.statements.length === 1) return 'privacy';
    if (code.includes('sessionStorage')) return 'decisions';
    if (code.includes('/api/event')) return 'event';
    if (code.includes('utm_campaign') || (code.includes('AbortController') && lazy.length))
      return 'permissions';
    return 'unknown';
  }
  return { role: role(), imports, lazy };
}
