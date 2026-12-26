import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { sep } from 'node:path';
import { test } from 'node:test';
import { examples, products } from './products.ts';

function collectionPaths(root) {
  return readdirSync(root, { recursive: true })
    .filter(path => path === 'content.config.ts' || path === 'content' || path.startsWith(`content${sep}`))
    .sort();
}

for (const { name, source, root } of [...products, ...examples]) {
  if (name === 'site') continue;
  test(`${name} assembles only its own collection sources`, () => {
    const assembled = `${root}/src`;
    const expected = collectionPaths(source);
    assert.deepEqual(collectionPaths(assembled), expected);
    for (const path of expected) {
      const file = `${source}/${path}`;
      if (statSync(file).isFile()) {
        assert.ok(readFileSync(file).equals(readFileSync(`${assembled}/${path}`)), file);
      }
    }
  });
}
