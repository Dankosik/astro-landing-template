import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { load } from 'cheerio';
import { modes } from './products.ts';

const read = file => readFileSync(file, 'utf8');

test('the studio uses the shared Markdown example inside a project', () => {
  const project = read('tests/fixtures/portfolio/content/projects/peaks/index.md');
  assert.ok(project.endsWith(read('tests/markdown/stress.md')));
});

for (const mode of modes) {
  const cwd = `.checks/portfolio/${mode}`;

  test(`portfolio ${mode} credits people without inventing pages for them`, () => {
    assert.deepEqual(globSync('specialists/**/*.html', { cwd }), []);
    for (const file of globSync('projects/*/index.html', { cwd })) {
      const $ = load(read(`${cwd}/${file}`));
      assert.ok($('#specialists li').length > 0, file);
      assert.equal($('#specialists a').length, 0, file);
    }
    for (const file of globSync('sitemap*.xml', { cwd })) {
      assert.doesNotMatch(read(`${cwd}/${file}`), /\/specialists\//, file);
    }
  });

  test(`portfolio ${mode} keeps noindex services accessible and offers a way back when empty`, () => {
    const home = load(read(`${cwd}/index.html`));
    assert.equal(home('#services a[href="/services/binding/"]').length, 1);
    const binding = load(read(`${cwd}/services/binding/index.html`));
    assert.equal(binding('link[rel="canonical"]').length, 0);
    assert.match(binding('meta[name=robots]').attr('content'), /noindex/);
    for (const file of globSync('services/*/index.html', { cwd })) {
      const $ = load(read(`${cwd}/${file}`));
      if ($('#projects a[href^="/projects/"]').length) continue;
      assert.match($('#projects').text(), /No projects to show yet/, file);
      assert.equal($('#projects a[href="/#projects"]').length, 1, file);
    }
  });
}
