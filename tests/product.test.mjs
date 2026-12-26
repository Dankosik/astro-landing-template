import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
