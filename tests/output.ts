import { statSync } from 'node:fs';
import { formPaths, type modes, type products } from './products.ts';

export function requireOutput(
  product: (typeof products)[number],
  mode: (typeof modes)[number],
  root: string,
) {
  const { name, dialogs = [], consent = [], scripts = {} } = product;
  const files = new Set(['index.html', '404.html']);
  for (const route of [...formPaths(product), ...dialogs, ...consent, ...Object.keys(scripts)]) {
    files.add(`${route.slice(1)}index.html`);
  }
  for (const file of files) {
    const path = `${root}/${file}`;
    if (!statSync(path, { throwIfNoEntry: false })?.isFile()) {
      throw new Error(`${name} ${mode} missing ${path}. Run pnpm build:fixtures ${name}`);
    }
  }
}
