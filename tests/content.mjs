import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { join, parse } from 'node:path';
import { parseFrontmatter } from 'astro/markdown';
import { load } from 'cheerio';

// Read the original files, before fixture assembly, loaders and product queries.
export function records(source, pattern, identify = file => parse(file).name) {
  const cwd = join(source, 'content');
  return globSync(pattern, { cwd })
    .sort()
    .map(file => {
      const text = readFileSync(join(cwd, file), 'utf8');
      const data = file.endsWith('.json') ? JSON.parse(text) : parseFrontmatter(text).frontmatter;
      return { ...data, id: identify(file) };
    });
}

export function checkPages(build, section, expected) {
  const actual = globSync(`${section}/**/*.html`, { cwd: build }).map(file =>
    `/${file}`.replace(/\/index\.html$/, '/'),
  );
  assert.deepEqual(actual.sort(), expected.toSorted(), `${build} /${section}/ emitted pages`);
}

export function page(build, path, heading) {
  const $ = load(readFileSync(join(build, path, 'index.html'), 'utf8'));
  if (heading) assert.equal($('main h1').text().trim(), heading.trim(), `${path} identity`);
  return $;
}

// Preserve duplicates, including when a view doesn't promise a particular order.
export function checkLinks($, path, selector, expected, ordered = true) {
  const actual = $(selector)
    .toArray()
    .map(node => $(node).attr('href'));
  if (ordered) assert.deepEqual(actual, expected, `${path} ${selector}`);
  else assert.deepEqual(actual.sort(), expected.toSorted(), `${path} ${selector}`);
}
