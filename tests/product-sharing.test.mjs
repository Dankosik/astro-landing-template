import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { load } from 'cheerio';

test('Terrain Press shares the print on both public pages and describes its website once', () => {
  for (const route of ['/', '/printing/']) {
    const $ = load(readFileSync(`.checks/production${route}index.html`, 'utf8'));
    assert.equal($('meta[property="og:locale"]').attr('content'), 'en_US', route);
    assert.equal(
      $('meta[property="og:image:alt"]').attr('content'),
      'A vermilion sun above layers of blue mountain peaks',
      route,
    );
    const image = new URL($('meta[property="og:image"]').attr('content'));
    assert.deepEqual(
      readFileSync(`.checks/production${image.pathname}`),
      readFileSync('src/site/high-pass.png'),
      route,
    );
    const schema = $('head script[type="application/ld+json"]');
    assert.equal(schema.length, route === '/' ? 1 : 0, route);
    if (route === '/') {
      assert.deepEqual(JSON.parse(schema.text()), {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Terrain Press',
        url: $('link[rel=canonical]').attr('href'),
      });
    }
  }
});
