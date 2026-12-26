import assert from 'node:assert/strict';
import { globSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { load } from 'cheerio';
import { productionOrigin } from '../src/platform/seo/origin.ts';
import { inspectModule } from './modules.ts';
import { contact, examples, expectations, fixtureForm, formPaths, modes, products } from './products.ts';

const origin = 'https://landing.example';
const read = (root, path) => readFileSync(`${root}/${path}`, 'utf8');

test('only an explicit production build can advertise an origin', () => {
  assert.equal(productionOrigin(undefined, origin), undefined);
  assert.equal(productionOrigin('preview', origin), undefined);
  assert.equal(productionOrigin('production', origin + '/'), origin);
  assert.throws(() => productionOrigin('prod', origin), /Unknown SITE_ENV: "prod"/);
  assert.throws(() => productionOrigin('production'), /Production requires SITE_ORIGIN/);
  for (const invalid of [
    'site.example',
    'http://site.example',
    `${origin}/subpath`,
    `${origin}?a=1`,
    `${origin}#fragment`,
    'https://user@site.example',
  ]) {
    assert.throws(
      () => productionOrigin('production', invalid),
      error => {
        assert.match(error.message, /SITE_ORIGIN must be an HTTPS origin/);
        assert.ok(!error.message.includes(invalid));
        return true;
      },
    );
  }
});

function checkDocument($, path) {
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

function checkScripts(
  $,
  path,
  { action, controls, dialog = false, entries = [], imports = [], lazy = [] } = {},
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
  const sources = [];
  for (const script of $('script[src]').toArray()) {
    const src = $(script).attr('src');
    assert.equal($(script).attr('type'), 'module', path);
    assert.match(src, /^\/_astro\/[^/]+\.js$/, path);
    assert.ok(assets.has(src), `${path} missing module ${src}`);
    sources.push(src);
  }
  const roles = sources.map(src => assets.get(src).role);
  assert.deepEqual(
    roles.sort(),
    entries.toSorted(),
    `${path} expected modules [${entries}], found [${roles}]`,
  );
  const dependencies = new Set();
  const deferred = new Set();
  const used = new Set(sources);
  for (const src of used) {
    const dependency = (specifier, targets) => {
      const url = new URL(specifier, origin + src);
      assert.equal(url.origin, origin, `${path} external import from ${src}`);
      assert.ok(assets.has(url.pathname), `${path} missing import ${specifier} from ${src}`);
      targets.add(url.pathname);
      used.add(url.pathname);
    };
    for (const specifier of assets.get(src).imports) dependency(specifier, dependencies);
    for (const specifier of assets.get(src).lazy) dependency(specifier, deferred);
  }
  function checkImports(paths, expected) {
    const actual = [...paths].map(src => assets.get(src).role);
    assert.deepEqual(
      actual.sort(),
      expected.toSorted(),
      `${path} expected imports [${expected}], found [${actual}]`,
    );
  }
  checkImports(dependencies, imports);
  checkImports(deferred, lazy);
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
  return [...used];
}

function checkLinks($, page, root, files) {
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

function checkDiscovery($, page, indexable) {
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

for (const product of [...products, ...examples]) {
  const { name, root, source, form, collector, receiver, attribution, dialogs = [], consent = [] } = product;
  const { isIndexable } = await import(`../${source}/site/indexing.ts`);
  for (const mode of modes) {
    test(`${name} ${mode} documents, local links and discovery agree`, () => {
      const build = `${root}/${mode}`;
      const files = new Set(globSync('**/*', { cwd: build }));
      const scripts = globSync('**/*.{js,mjs,cjs}', { cwd: build });
      const assets = new Map(scripts.map(path => [`/${path}`, inspectModule(read(build, path))]));
      const code = scripts.map(path => read(build, path)).join('\n');
      assert.equal(code.includes('sessionStorage'), consent.length > 0, build);
      assert.equal(code.includes('utm_campaign'), Boolean(attribution), build);
      assert.equal(code.includes('Idempotency-Key'), Boolean(receiver && mode === 'production'), build);
      assert.equal(code.includes('/api/event'), Boolean(collector), build);
      if (!collector) assert.doesNotMatch(code, /plausible|consultancy\.example|Lead Accepted|CTA Click/i);
      for (const route of [...formPaths(product), ...dialogs, ...consent]) {
        assert.ok(files.has(`${route.slice(1)}index.html`), `${build} missing declared route ${route}`);
      }
      for (const file of globSync('**/*.{html,js,css}', { cwd: build })) {
        const content = read(build, file);
        assert.doesNotMatch(
          content,
          /formcarry\.com|startReceiver|RECEIVER_DB|node:sqlite|startCollector/,
          file,
        );
        if (form && mode === 'preview') assert.ok(!content.includes(form.production), file);
      }
      assert.ok(files.has('index.html') && files.has('404.html'), `${build} needs a root and error page`);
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

test('IDs must be unique within each document even without incoming links', () => {
  const page = extra =>
    load(`<html lang="en"><title>Review</title><meta name="description" content="Details">
    <main><h1 id="session.details">Review</h1>${extra}</main></html>`);
  checkDocument(page(''), 'index.html');
  checkDocument(page(''), 'other.html');
  assert.throws(
    () => checkDocument(page('<p id="session.details">Brand</p>'), 'other.html'),
    /other\.html duplicate id="session\.details"/,
  );
});

test('valid fragments resolve and a broken local link or mismatched canonical identifies its source', t => {
  const root = mkdtempSync(join(tmpdir(), 'links-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const home = `<h1 id="details:now">Details</h1><a name="legacy"></a>
    <a href="#details:now">Details</a><a href="#legacy">Legacy</a>
    <a href="#">Start</a><a href="#top">Top</a>`;
  writeFileSync(join(root, 'index.html'), home);
  const files = new Set(globSync('**/*', { cwd: root }));
  checkLinks(load(home), new URL('/', origin), root, files);
  const page = new URL('/example/', origin);
  checkLinks(load('<a href="../#details%3Anow">Details</a>'), page, root, files);
  const broken = load('<a href="./missing.txt">Download</a>');
  assert.throws(() => checkLinks(broken, page, root, files), /example\/.*missing\.txt.*missing local file/);
  const fragment = load('<a href="../#missing:id">Details</a>');
  assert.throws(() => checkLinks(fragment, page, root, files), /example\/.*#missing:id.*missing anchor/);
  const canonical = load(`<link rel="canonical" href="${origin}/">`);
  assert.throws(() => checkDiscovery(canonical, page, true), /example\/ wrong canonical/);
});

test('plain pages allow JSON-LD and reject client code', () => {
  checkScripts(load('<script type="application/ld+json">{"@type":"WebSite"}</script>'), '/');
  for (const html of [
    '<script>alert(1)</script>',
    '<script type="other">{}</script>',
    '<script type="application/ld+json" src="/app.js">{}</script>',
    '<script type="application/ld+json">alert(1)</script>',
    '<a onclick="alert(1)">Action</a>',
    '<a href="javascript:alert(1)">Action</a>',
  ]) {
    assert.throws(() => checkScripts(load(html), '/example/'), /example\//, html);
  }
});

test('only declared dialog routes may load the dialog module', () => {
  const assets = new Map([
    ['/_astro/note.js', inspectModule('panel.showModal()')],
    ['/_astro/other.js', inspectModule('console.log(1)')],
  ]);
  const site = { dialogs: ['/visit/'] };
  const panel = '<dialog></dialog>';
  const script = '<script type="module" src="/_astro/note.js"></script>';
  const visit = html => checkScripts(load(html), '/visit/', expectations(site, 'preview', '/visit/'), assets);
  assert.deepEqual(visit(panel + script), ['/_astro/note.js']);
  assert.throws(() => visit(panel), /visit\/ expected modules/);
  assert.throws(() => visit(script), /visit\/ unexpected dialog markup/);
  assert.throws(
    () => visit(panel + script.replace('note.js', 'other.js')),
    /visit\/ expected modules.*unknown/,
  );
  assert.throws(
    () => checkScripts(load(script), '/', expectations(site, 'preview', '/'), assets),
    /\/ expected modules/,
  );
  assert.throws(() => visit(`${panel}${script}<a onclick="open()">Note</a>`), /inline handler/);
  for (const extra of ['import "./other.js"', 'export * from "./other.js"', 'import("./other.js")']) {
    assets.set('/_astro/note.js', inspectModule(`panel.showModal(); ${extra}`));
    assert.throws(() => visit(panel + script), /visit\/ expected imports \[\], found \[unknown\]/, extra);
  }
});

test('native POST needs no module, and a different module cannot stand in for the enhancement', () => {
  const path = '/request/';
  const form = { ...contact, path, enhanced: false };
  const html = `<form action="${form.preview}" method="post"></form>`;
  const page = expectations({ form }, 'preview', path);
  assert.deepEqual(checkScripts(load(html), path, page), []);
  const enhanced = expectations({ form: { ...form, enhanced: true } }, 'preview', path);
  assert.throws(() => checkScripts(load(html), path, enhanced), /request\/ expected modules \[form\]/);
  const other = '<script src="/_astro/note.js" type="module"></script>';
  const assets = new Map([['/_astro/note.js', inspectModule('panel.showModal()')]]);
  assert.throws(
    () => checkScripts(load(html + other), path, enhanced, assets),
    /expected modules \[form\], found \[dialog\]/,
  );
  assert.throws(
    () => checkScripts(load(html + other), path, page, assets),
    /expected modules \[\], found \[dialog\]/,
  );
});

test('site and fixture receivers use distinct loopback ports in both profiles', () => {
  const site = products.find(product => product.name === 'site');
  const fixture = products.find(product => product.name === 'forms');
  const ports = new Set();
  // Exercise the documented opt-in even when the current site has no form.
  for (const form of [site.form ?? contact, fixture.form]) {
    for (const action of [form.preview, form.production]) {
      const { hostname, port } = new URL(action);
      assert.equal(hostname, '127.0.0.1', action);
      assert.ok(port && !ports.has(port), `Expected a dedicated receiver port for ${action}`);
      ports.add(port);
    }
  }
});

test('a preview with a protected action fails the build contract before submission', () => {
  const page = load(`<form action="${fixtureForm.production}" method="post"></form>
    <script type="module" src="/_astro/form.js"></script>`);
  assert.throws(
    () => checkScripts(page, fixtureForm.path, { action: fixtureForm.preview }),
    /wrong recipient/,
  );
});
