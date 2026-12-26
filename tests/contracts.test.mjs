import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { load } from 'cheerio';
import { productionOrigin } from '../src/platform/seo/origin.ts';

const origin = 'https://landing.example';
const read = (root, path) => readFileSync(`${root}/${path}`, 'utf8');

test('only an explicit production build can advertise an origin', () => {
  assert.equal(productionOrigin(undefined, origin), undefined);
  assert.equal(productionOrigin('preview', origin), undefined);
  assert.throws(() => productionOrigin('prod', origin), /SITE_ENV/);
  for (const invalid of [undefined, 'http://site.example', origin + '/subpath', origin + '?a=1', 'https://user@site.example']) {
    assert.throws(() => productionOrigin('production', invalid), /SITE_ORIGIN/);
  }
});

for (const mode of ['preview', 'production']) {
  const root = `.checks/${mode}`;
  const pages = globSync('**/*.html', { cwd: root });
  test(`${mode} pages have a usable static document and local resources`, () => {
    assert.ok(pages.includes('index.html') && pages.includes('404.html'));
    for (const path of pages) {
      const $ = load(read(root, path));
      assert.ok($('html').attr('lang'), path);
      assert.ok($('title').text().trim(), path);
      assert.ok($('meta[name=description]').attr('content'), path);
      assert.equal($('main h1').length, 1, path);
      assert.equal($('script, astro-island, style, [style]').length, 0, path);
      assert.equal($('img:not([alt]), img:not([width]), img:not([height]), img[loading=lazy][fetchpriority=high]').length, 0, path);
      for (const element of $('img, link[rel=stylesheet], link[rel=icon], a').toArray()) {
        const href = $(element).attr('src') ?? $(element).attr('href');
        assert.ok(href, path);
        const url = new URL(href, new URL(path, origin));
        if (url.origin !== origin && element.tagName === 'a') continue;
        assert.equal(url.origin, origin);
        const file = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
        assert.ok(readFileSync(root + file).length, file);
        if (url.hash) assert.ok(load(read(root, file))(url.hash).length, href);
      }
    }
  });
}

test('preview omits discovery and marks every page noindex', () => {
  const root = '.checks/preview';
  assert.deepEqual(globSync('sitemap*.xml', { cwd: root }), []);
  assert.doesNotMatch(read(root, 'robots.txt'), /Sitemap:|Disallow: *\//i);
  for (const path of globSync('**/*.html', { cwd: root })) {
    const $ = load(read(root, path));
    assert.match($('meta[name=robots]').attr('content'), /noindex/, path);
    assert.equal($('link[rel=canonical]').length, 0, path);
  }
});

test('production discovery agrees with every indexable document in both directions', () => {
  const root = '.checks/production';
  const indexable = [];
  for (const path of globSync('**/*.html', { cwd: root })) {
    const $ = load(read(root, path));
    const excluded = $('meta[name=robots]').attr('content')?.includes('noindex') ?? false;
    if (path === '404.html' || path === 'privacy/index.html') assert.ok(excluded, path);
    if (path === 'index.html') assert.ok(!excluded, path);
    if (excluded) {
      assert.equal($('link[rel=canonical]').length, 0, path);
      continue;
    }
    const canonical = new URL(path.replace(/index\.html$/, ''), origin).href;
    assert.equal($('link[rel=canonical]').length, 1);
    assert.equal($('link[rel=canonical]').attr('href'), canonical);
    assert.equal($('meta[property="og:url"]').attr('content'), canonical);
    const image = new URL($('meta[property="og:image"]').attr('content'));
    assert.equal(image.origin, origin);
    assert.ok(readFileSync(root + image.pathname).length);
    indexable.push(canonical);
  }
  const robots = read(root, 'robots.txt');
  assert.doesNotMatch(robots, /Disallow: *\//i);
  const locations = (url) => {
    const sitemap = new URL(url);
    assert.equal(sitemap.origin, origin);
    const $ = load(read(root, sitemap.pathname), { xml: true });
    return $('loc').toArray().map(node => $(node).text());
  };
  const files = locations(robots.match(/^Sitemap: (\S+)$/m)?.[1]);
  assert.deepEqual(files.flatMap(locations).sort(), indexable.sort());
});
