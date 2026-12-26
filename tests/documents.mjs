import assert from 'node:assert/strict';
import { globSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { load } from 'cheerio';
import { checkSources, moduleImports, moduleReport, verifyModule } from './modules.ts';
import { requireOutput } from './output.ts';
import { expectations, modes } from './products.ts';

const origin = 'https://landing.example';
const read = (root, path) => readFileSync(`${root}/${path}`, 'utf8');

export function checkDocument($, path) {
  const ids = new Set();
  for (const { attribs } of $('[id]').toArray()) {
    assert.ok(!ids.has(attribs.id), `${path} duplicate id="${attribs.id}"`);
    ids.add(attribs.id);
  }
  assert.ok($('html').attr('lang')?.trim(), `${path} needs a language`);
  assert.ok($('head title').text().trim(), `${path} needs a title`);
  assert.ok($('meta[name=description]').attr('content')?.trim(), `${path} needs a description`);
  assert.equal($('main').length, 1, `${path} needs one main`);
  assert.equal($('main h1').length, 1, `${path} needs one primary heading`);
  assert.ok($('main h1').text().trim(), `${path} has an empty primary heading`);
  assert.equal($('style, [style]').length, 0, `${path} requires external stylesheets`);
  const invalid = $(
    'img:not([alt]), img:not([width]), img:not([height]), img[loading=lazy][fetchpriority=high]',
  );
  assert.equal(invalid.length, 0, `${path} has missing image attributes or conflicting loading hints`);
}

export function checkScripts(
  $,
  path,
  { action, controls, dialog = false, entries = [], sources = [], lazy = [] } = {},
  assets = new Map(),
) {
  assert.equal(
    $('astro-island, [formaction], link[rel~=preconnect], link[rel~=dns-prefetch], link[rel~=modulepreload]')
      .length,
    0,
    path,
  );
  assert.equal($('form').length, Number(Boolean(action)), `${path} unexpected form count`);
  assert.equal($('dialog').length > 0, dialog, `${path} unexpected dialog markup`);
  assert.equal($('#consent').length, Number(Boolean(controls)), `${path} unexpected consent controls`);
  if (action) {
    assert.equal($('form').attr('action'), action, `${path} wrong recipient`);
    assert.equal($('form').attr('method')?.toLowerCase(), 'post', path);
  }
  const roots = [];
  for (const script of $('script[src]').toArray()) {
    const src = $(script).attr('src');
    assert.equal($(script).attr('type'), 'module', path);
    assert.match(src, /^\/_astro\/[^/]+\.js$/, path);
    assert.ok(assets.has(src), `${path} missing module ${src}`);
    roots.push(src);
  }
  const actual = roots.map(src => assets.get(src).entry);
  assert.deepEqual(
    actual.sort(),
    entries.toSorted(),
    `${path} expected modules [${entries}], found [${actual}]`,
  );
  // Finish the static closure first. Static imports of a lazy module are lazy too.
  const initial = new Set(roots);
  const deferred = new Set();
  for (const group of [initial, deferred]) {
    for (const src of group) {
      const dependency = (specifier, targets) => {
        const url = new URL(specifier, origin + src);
        assert.equal(url.origin, origin, `${path} external import from ${src}`);
        assert.ok(assets.has(url.pathname), `${path} missing import ${specifier} from ${src}`);
        if (!initial.has(url.pathname)) targets.add(url.pathname);
      };
      for (const specifier of assets.get(src).imports) dependency(specifier, group);
      for (const specifier of assets.get(src).lazy) dependency(specifier, deferred);
    }
    if (group === initial) for (const src of initial) deferred.delete(src);
  }
  checkSources(
    [...initial].map(src => assets.get(src)),
    [...entries, ...sources],
    path,
    lazy.length > 0,
  );
  checkSources(
    [...deferred].map(src => assets.get(src)),
    lazy,
    `${path} deferred`,
    lazy.length > 0,
  );
  for (const script of $('script:not([src])').toArray()) {
    assert.equal($(script).attr('type'), 'application/ld+json', `${path} contains an unexpected script`);
    assert.doesNotThrow(() => {
      const data = JSON.parse($(script).text());
      assert.ok(data && typeof data === 'object', 'Expected a JSON-LD object or array');
    }, `${path} contains invalid JSON-LD`);
  }
  for (const element of $('*').toArray()) {
    for (const [name, value] of Object.entries(element.attribs)) {
      assert.doesNotMatch(name, /^on/i, `${path} contains inline handler ${name}`);
      if (['href', 'src', 'action', 'formaction'].includes(name)) {
        assert.notEqual(URL.parse(value, origin)?.protocol, 'javascript:', `${path} contains a script URL`);
      }
    }
  }
  return [...initial, ...deferred];
}

export function checkLinks($, page, root, files) {
  for (const element of $(
    'img, script[src], link[rel~=stylesheet], link[rel~=icon], link[rel~=preload][href], a',
  ).toArray()) {
    const href = $(element).attr(['img', 'script'].includes(element.tagName) ? 'src' : 'href');
    if (element.tagName === 'a' && href === undefined && element.attribs.name?.trim()) continue;
    assert.ok(href?.trim(), `${page.pathname} missing URL on <${element.tagName}>`);
    const url = new URL(href, page);
    if (url.origin !== origin && element.tagName === 'a') continue;
    const source = `${page.pathname} → ${href}`;
    assert.equal(url.origin, origin, `${source} loads an external resource`);
    let file = decodeURIComponent(url.pathname.slice(1));
    if (url.pathname.endsWith('/')) file += 'index.html';
    else if (files.has(`${file}/index.html`)) file += '/index.html';
    assert.ok(files.has(file), `${source} missing local file ${file}`);
    const info = statSync(`${root}/${file}`);
    assert.ok(info.isFile() && info.size, `${source} needs a nonempty file`);
    if (url.hash && file.endsWith('.html')) {
      const target = load(read(root, file));
      const id = decodeURIComponent(url.hash.slice(1));
      const found = target('[id], a[name]')
        .toArray()
        .some(node => node.attribs.id === id || (node.tagName === 'a' && node.attribs.name === id));
      assert.ok(found || id.toLowerCase() === 'top', `${source} missing anchor in ${file}`);
    }
  }
}

export function checkDiscovery($, page, indexable) {
  const noindex = $('meta[name=robots]')
    .toArray()
    .some(node => /\bnoindex\b/i.test($(node).attr('content')));
  assert.equal(noindex, !indexable, `${page.pathname} noindex disagrees with indexing policy`);
  const canonical = $('link[rel~=canonical]');
  assert.equal(canonical.length, Number(indexable), `${page.pathname} wrong canonical count`);
  if (indexable) assert.equal(canonical.attr('href'), page.href, `${page.pathname} wrong canonical URL`);
}

function checkSitemap(root, mode, indexable) {
  const robots = read(root, 'robots.txt');
  assert.doesNotMatch(robots, /Disallow: *\//i);
  if (mode === 'preview') {
    assert.doesNotMatch(robots, /Sitemap:/i);
    assert.deepEqual(globSync('sitemap*.xml', { cwd: root }), []);
    return;
  }
  const locations = (href, selector) => {
    const url = new URL(href);
    assert.equal(url.origin, origin, href);
    const $ = load(read(root, url.pathname), { xml: true });
    const entries = $(selector)
      .toArray()
      .map(node => $(node).text());
    assert.ok(entries.length, `${href} has no entries`);
    return entries;
  };
  const maps = [...robots.matchAll(/^Sitemap: (\S+)$/gim)];
  assert.equal(maps.length, 1, 'Expected one sitemap index in robots.txt');
  const files = locations(maps[0][1], 'sitemapindex > sitemap > loc');
  const pages = files.flatMap(file => locations(file, 'urlset > url > loc'));
  assert.deepEqual(pages.sort(), indexable.sort(), 'Sitemap must list exactly the indexable pages');
}

export async function registerDocuments(product) {
  const { name, root, source, form, collector } = product;
  const { isIndexable } = await import(`../${source}/site/indexing.ts`);
  for (const mode of modes) {
    test(`${name} ${mode} documents, local links and discovery agree`, () => {
      const build = `${root}/${mode}`;
      requireOutput(product, mode, build);
      const files = new Set(globSync('**/*', { cwd: build }));
      const scripts = globSync('**/*.{js,mjs,cjs}', { cwd: build });
      const report = moduleReport(build);
      const assets = new Map();
      for (const file of scripts) {
        const url = `/${file}`;
        const code = read(build, file);
        const chunk = verifyModule(report.get(url), url, code);
        assets.set(url, { ...chunk, ...moduleImports(code) });
        // Check for disabled destinations and payload fields even inside an allowed source.
        if (!collector)
          assert.doesNotMatch(code, /\/api\/event|plausible|consultancy\.example|Lead Accepted|CTA Click/i);
        if (!product.attribution) assert.doesNotMatch(code, /utm_campaign/);
        if (!product.receiver || mode !== 'production') assert.doesNotMatch(code, /Idempotency-Key/);
      }
      assert.deepEqual(new Set(assets.keys()), new Set(report.keys()), `${build} missing executable assets`);
      for (const file of globSync('**/*.{html,js,css}', { cwd: build })) {
        const content = read(build, file);
        assert.doesNotMatch(
          content,
          /formcarry\.com|startReceiver|RECEIVER_DB|node:sqlite|startCollector/,
          file,
        );
        if (form && mode === 'preview') assert.ok(!content.includes(form.production), file);
      }
      const indexable = [];
      const used = new Set();
      for (const path of files) {
        if (!path.endsWith('.html')) continue;
        const page = new URL(`/${path}`.replace(/\/index\.html$/, '/'), origin);
        const $ = load(read(build, path));
        checkDocument($, path);
        const expected = expectations(product, mode, page.pathname);
        for (const src of checkScripts($, path, expected, assets)) used.add(src);
        checkLinks($, page, build, files);
        const include = mode === 'production' && path !== '404.html' && isIndexable(page.pathname);
        checkDiscovery($, page, include);
        if (include) indexable.push(page.href);
      }
      assert.deepEqual(used, new Set(assets.keys()), `${build} unused executable assets`);
      checkSitemap(build, mode, indexable);
    });
  }
}
