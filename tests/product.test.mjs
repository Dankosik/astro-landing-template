import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { load } from 'cheerio';

test('Terrain Press publishes the collection and print guide and excludes the privacy notice', () => {
  for (const route of ['/', '/printing/', '/privacy/']) {
    const $ = load(readFileSync(`.checks/production${route}index.html`, 'utf8'));
    assert.match($('head title').text(), /Terrain Press/, route);
    assert.equal(
      $('meta[name=robots]').attr('content')?.includes('noindex') ?? false,
      route === '/privacy/',
      route,
    );
  }
});

for (const mode of ['preview', 'production']) {
  test(`the text-only ${mode} carries no Terrain Press branding or styles`, () => {
    const root = `.checks/text/${mode}`;
    const files = globSync('**/*.*', { cwd: root });
    for (const file of files) {
      assert.doesNotMatch(file, /dm-sans|high-pass/i);
      const content = readFileSync(`${root}/${file}`, 'utf8');
      assert.doesNotMatch(content, /Terrain Press|High[ -]Pass|DM[ -]Sans|--color-sun|\.article\b/i, file);
    }
  });
}
