import assert from 'node:assert/strict';
import { globSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { load } from 'cheerio';
import { productionOrigin } from '../src/platform/seo/origin.ts';
import { checkDiscovery, checkDocument, checkLinks, checkScripts, registerDocuments } from './documents.mjs';
import { moduleImports, moduleReport, verifyModule } from './modules.ts';
import { contact, examples, expectations, fixtureForm, products } from './products.ts';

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

for (const product of [...products, ...examples]) {
  if (product.name !== 'site') await registerDocuments(product);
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
    [
      '/_astro/note.js',
      {
        entry: 'src/site/Panel.astro',
        sources: ['src/platform/dialog/enhance.ts'],
        ...moduleImports('panel.open()'),
      },
    ],
    [
      '/_astro/other.js',
      { entry: 'src/site/Other.astro', sources: [], ...moduleImports('console.log("showModal")') },
    ],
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
    /visit\/ expected modules.*Other.astro/,
  );
  assert.throws(
    () => checkScripts(load(script), '/', expectations(site, 'preview', '/'), assets),
    /\/ expected modules/,
  );
  assert.throws(() => visit(`${panel}${script}<a onclick="open()">Note</a>`), /inline handler/);
  const note = assets.get('/_astro/note.js');
  for (const extra of ['import "./other.js"', 'export * from "./other.js"', 'import("./other.js")']) {
    assets.set('/_astro/note.js', { ...note, ...moduleImports(extra) });
    assert.throws(() => visit(panel + script), /expected sources.*Other.astro/, extra);
  }
  assets.set('/_astro/note.js', { ...note, sources: [...note.sources, 'src/site/Extra.ts'] });
  assert.throws(() => visit(panel + script), /expected sources.*Extra.ts/);
});

test('a product entry can share code while a deferred feature must stay off the initial path', () => {
  const path = '/guide/';
  const entry = 'src/pages/guide.astro';
  const shared = 'src/site/units.ts';
  const lazy = ['src/site/plot.ts', 'src/site/scale.ts'];
  const product = { scripts: { [path]: { entries: [entry], sources: [shared], lazy } } };
  const page = load('<script type="module" src="/_astro/read.js"></script>');
  const assets = new Map([
    ['/_astro/read.js', { entry, sources: [entry, shared], ...moduleImports('import("./draw.js")') }],
    ['/_astro/draw.js', { sources: [lazy[0]], ...moduleImports('import "./scale.js"') }],
    ['/_astro/scale.js', { sources: [lazy[1]], ...moduleImports('') }],
  ]);
  const check = () => checkScripts(page, path, expectations(product, 'production', path), assets);
  assert.equal(check().length, 3);
  assets.set('/_astro/read.js', {
    entry,
    sources: [entry],
    ...moduleImports('import "./shared.js"; import("./draw.js")'),
  });
  assets.set('/_astro/shared.js', { sources: [shared], ...moduleImports('') });
  assert.equal(check().length, 4);
  assets.set('/_astro/read.js', { entry, sources: [entry, shared], ...moduleImports('import "./draw.js"') });
  assert.throws(check, /guide.*expected sources.*plot.ts/);
  for (const target of ['https://other.example/draw.js', './missing.js']) {
    assets.set('/_astro/read.js', {
      entry,
      sources: [entry, shared],
      ...moduleImports(`import "${target}"`),
    });
    assert.throws(check, /external import|missing import/);
  }
  assert.throws(() => moduleImports('import(target)'), /Expected a local module URL/);
});

test('native POST needs no module, and a different module cannot stand in for the enhancement', () => {
  const path = '/request/';
  const form = { ...contact, path, enhanced: false };
  const html = `<form action="${form.preview}" method="post"></form>`;
  const page = expectations({ form }, 'preview', path);
  assert.deepEqual(checkScripts(load(html), path, page), []);
  const enhanced = expectations({ form: { ...form, enhanced: true } }, 'preview', path);
  assert.throws(() => checkScripts(load(html), path, enhanced), /request\/ expected modules.*contact.astro/);
  const other = '<script src="/_astro/note.js" type="module"></script>';
  const assets = new Map([['/_astro/note.js', { entry: 'src/site/Panel.astro' }]]);
  for (const expected of [enhanced, page]) {
    assert.throws(
      () => checkScripts(load(html + other), path, expected, assets),
      /expected modules.*Panel.astro/,
    );
  }
});

test('a report cannot authorize changed JavaScript at the same URL', () => {
  const product = examples.find(example => example.name === 'dialog');
  const build = `${product.root}/production`;
  const [chunk] = moduleReport(build).values();
  const code = read(build, chunk.url);
  verifyModule(chunk, chunk.url, code);
  assert.throws(
    () => verifyModule(chunk, chunk.url, code + 'console.log("showModal")'),
    /differs from build report/,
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
