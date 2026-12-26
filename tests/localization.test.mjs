import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, globSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { load } from 'cheerio';
import { translations } from '../src/platform/localization/translations.ts';

const root = '.checks/consultancy';
const origin = 'https://landing.example';
const pairs = [
  { 'en-GB': '/', 'de-DE': '/de/' },
  { 'en-GB': '/contact/', 'de-DE': '/de/anfrage/' },
];
const html = (mode, path) => load(readFileSync(`${root}/${mode}${path}index.html`, 'utf8'));

test('translated pages publish one complete, reciprocal set per topic and one localized sharing card', () => {
  const expected = new Set([`${origin}/notes/`]);
  for (const pair of pairs) {
    for (const [language, path] of Object.entries(pair)) {
      expected.add(origin + path);
      const $ = html('production', path);
      const other = language === 'en-GB' ? 'de-DE' : 'en-GB';
      assert.equal($('html').attr('lang'), language);
      assert.equal($('link[rel=canonical]').attr('href'), origin + path);
      assert.equal($('nav a').attr('lang'), other);
      assert.equal($('nav a').attr('href'), pair[other]);
      assert.equal($('head link[rel=alternate]').length, 3);
      for (const [tag, target] of Object.entries({ ...pair, 'x-default': pair['en-GB'] })) {
        assert.equal($(`link[rel=alternate][hreflang="${tag}"]`).attr('href'), origin + target, path);
      }
      const og = property => $(`meta[property="og:${property}"]`).attr('content');
      assert.equal(og('locale'), language.replace('-', '_'));
      assert.equal(og('locale:alternate'), other.replace('-', '_'));
      assert.equal(og('url'), origin + path);
      assert.equal(og('title'), $('title').text());
      assert.equal(og('description'), $('meta[name=description]').attr('content'));
      assert.match(og('description'), language === 'de-DE' ? /Sie/ : /team workshop/);
      assert.equal($('script').length, Number(path === '/contact/' || path === '/de/anfrage/'));
    }
  }
  const notes = html('production', '/notes/');
  assert.equal(notes('link[rel=canonical]').attr('href'), `${origin}/notes/`);
  assert.equal(notes('link[rel=alternate], [lang="de-DE"], script').length, 0);
  const xml = path => load(readFileSync(`${root}/production${path}`, 'utf8'), { xml: true });
  const locations = path => {
    const $ = xml(path);
    return $('loc')
      .toArray()
      .map(node => $(node).text());
  };
  const entries = locations('/sitemap-index.xml').flatMap(url => locations(new URL(url).pathname));
  assert.deepEqual(entries.sort(), [...expected].sort());
  assert.equal(globSync('**/*.js', { cwd: `${root}/production` }).length, 1);
});

test('preview and errors publish no variants, and a single language needs no alternate links or script', () => {
  for (const build of [`${root}/preview`, `${root}/production`, '.checks/text/production']) {
    const files = globSync('**/*.html', { cwd: build });
    assert.ok(files.includes('index.html') && files.includes('404.html'), build);
    for (const file of files) {
      const $ = load(readFileSync(`${build}/${file}`, 'utf8'));
      if (build.includes('/text/')) {
        assert.equal($('link[rel=alternate], script, nav [lang]').length, 0);
      } else if (build.endsWith('/preview') || file === '404.html') {
        assert.equal($('link[rel=alternate], link[rel=canonical], meta[property^="og:"]').length, 0);
        assert.match($('meta[name=robots]').attr('content'), /noindex/);
      }
    }
  }
  assert.deepEqual(globSync('sitemap*.xml', { cwd: `${root}/preview` }), []);
});

test('locale diagnostics identify the entry and the correction', () => {
  const check = (language, name = 'Deutsch') =>
    translations({
      locales: { en: { language: 'en', name: 'English' }, de: { language, name } },
      required: [],
      messages: {},
      paths: {},
      fallback: 'en',
      isIndexable: () => true,
    });
  assert.throws(() => check('de', ' '), /Missing locale name for de/);
  assert.throws(() => check('de_DE'), /Invalid language tag for de: de_DE/);
  assert.throws(() => check('de-de'), /Non-canonical language tag for de: use de-DE instead of de-de/);
  assert.throws(() => check('en'), /Duplicate language tag for de: en/);
});

test('required counterparts fail explicitly, excluded translations stay out of public metadata', () => {
  const config = {
    locales: { en: { language: 'en', name: 'English' }, de: { language: 'de', name: 'Deutsch' } },
    required: ['link'],
    messages: { en: { link: 'Open' }, de: { link: 'Öffnen' } },
    paths: { summary: { en: '/' } },
    fallback: 'en',
    isIndexable: path => path === '/',
  };
  assert.throws(() => translations(config), /Missing path for de: summary/);
  config.paths.summary.de = '/de';
  assert.throws(() => translations(config), /Invalid path for de: summary \(\/de\).*ending with "\/"/);
  config.paths.summary.de = '/';
  assert.throws(() => translations(config), /Duplicate path for de: summary \(\/\)/);
  config.paths.summary.de = '/de/';
  assert.deepEqual(translations(config)[0].alternates, {});
  config.paths.summary.de = '/de/%C3/';
  assert.throws(() => translations(config), /Invalid path for de: summary/);
  config.paths.summary = { en: '/café/', de: '/caf%C3%A9/' };
  assert.throws(() => translations(config), /Duplicate path for de: summary/);
});

function copySite(t) {
  const cwd = mkdtempSync('.checks/translation-');
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  for (const file of ['astro.config.ts', 'package.json', 'tsconfig.json', 'src', 'public']) {
    cpSync(`${root}/${file}`, `${cwd}/${file}`, { recursive: true });
  }
  return cwd;
}

function build(cwd) {
  const result = spawnSync(resolve('node_modules/.bin/astro'), ['build'], {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      SITE_ENV: 'production',
      SITE_ORIGIN: origin,
      PUBLIC_ACTION: 'http://127.0.0.1:4421/s/test',
      ASTRO_TELEMETRY_DISABLED: '1',
    },
  });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  return path => load(readFileSync(`${cwd}/dist/${path}`, 'utf8'), { xml: path.endsWith('.xml') });
}

test('Unicode routes agree with language links, canonical URLs and the sitemap', t => {
  const cwd = copySite(t);
  const file = `${cwd}/src/site/indexing.ts`;
  const source = readFileSync(file, 'utf8');
  const paths = source.replace("'/de/'", "'/de/über/'").replace("'/de/anfrage/'", "'/de/%C3%BCbung/'");
  assert.notEqual(paths, source);
  writeFileSync(file, paths);
  const read = build(cwd);
  const xml = read('sitemap-0.xml');
  const sitemap = xml('loc')
    .toArray()
    .map(node => xml(node).text());
  for (const [en, de] of [
    ['', 'de/über/'],
    ['contact/', 'de/übung/'],
  ]) {
    const url = encodeURI(`/${de}`);
    const english = read(`${en}index.html`);
    const german = read(`${de}index.html`);
    assert.equal(english('nav a').attr('href'), url);
    assert.equal(english('link[hreflang="de-DE"]').attr('href'), origin + url);
    assert.equal(german('link[rel=canonical]').attr('href'), origin + url);
    assert.equal(german('link[hreflang="en-GB"]').attr('href'), `${origin}/${en}`);
    assert.ok(sitemap.includes(origin + url));
  }
});

test('distinct scripts keep both hreflang links without repeating the same Open Graph locale', t => {
  const cwd = copySite(t);
  const file = `${cwd}/src/site/copy.ts`;
  const source = readFileSync(file, 'utf8');
  const scripts = source.replace('en-GB', 'sr-Latn-RS').replace('de-DE', 'sr-Cyrl-RS');
  assert.notEqual(scripts, source);
  writeFileSync(file, scripts);
  const $ = build(cwd)('index.html');
  assert.equal($('link[hreflang="sr-Latn-RS"]').attr('href'), `${origin}/`);
  assert.equal($('link[hreflang="sr-Cyrl-RS"]').attr('href'), `${origin}/de/`);
  assert.equal($('meta[property="og:locale"]').attr('content'), 'sr_RS');
  assert.equal($('meta[property="og:locale:alternate"]').length, 0);
});

test('the Astro build identifies a missing German form message before publishing', t => {
  const cwd = copySite(t);
  const copy = `${cwd}/src/site/copy.ts`;
  const source = readFileSync(copy, 'utf8');
  const broken = source.replace(/pending: 'Ihre .*?',/, '');
  assert.notEqual(source, broken);
  writeFileSync(copy, broken);
  const result = spawnSync(resolve('node_modules/.bin/astro'), ['build'], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, SITE_ENV: 'preview', ASTRO_TELEMETRY_DISABLED: '1' },
  });
  assert.equal(result.status, 1, result.error?.message);
  assert.match(result.stdout + result.stderr, /Missing message for de: pending/);
});
