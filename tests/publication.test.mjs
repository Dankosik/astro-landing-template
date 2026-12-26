import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { stripVTControlCharacters } from 'node:util';
import { load } from 'cheerio';
import { fixtureTime, modes } from './products.ts';

function copy(t, name) {
  const cwd = mkdtempSync(`.checks/${name}-publication-`);
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  for (const file of ['astro.config.ts', 'package.json', 'tsconfig.json', 'src', 'public']) {
    cpSync(`.checks/${name}/${file}`, `${cwd}/${file}`, { recursive: true });
  }
  return cwd;
}

function build(cwd, mode, time, error) {
  const result = spawnSync(resolve('node_modules/.bin/astro'), ['build'], {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      ASTRO_TELEMETRY_DISABLED: '1',
      SITE_ENV: mode,
      SITE_ORIGIN: mode === 'production' ? 'https://landing.example' : '',
      CONTENT_BUILD_TIME: time,
    },
  });
  const log = stripVTControlCharacters(result.stdout + result.stderr);
  assert.equal(result.status, error ? 1 : 0, result.error?.message ?? log);
  if (error) return assert.match(log, error);
  assert.doesNotMatch(log, /Invalid content reference/);
  const files = new Map();
  for (const file of readdirSync(`${cwd}/dist`, { recursive: true, withFileTypes: true })) {
    if (!file.isFile()) continue;
    const path = `${file.parentPath}/${file.name}`;
    files.set(path.slice(`${cwd}/dist`.length), readFileSync(path));
  }
  return files;
}

function absent(files, ...markers) {
  for (const [path, bytes] of files) {
    for (const marker of markers) {
      assert.ok(
        !bytes.includes(marker),
        `${path} contains ${typeof marker === 'string' ? marker : 'private image bytes'}`,
      );
    }
  }
}

const boundary = '2099-01-01T00:00:00Z';
const after = '2099-01-01T00:00:01Z';

for (const mode of modes) {
  test(`${mode} uses one article set for pages, links, downloads and images on warm builds`, t => {
    const cwd = copy(t, 'editorial');
    const document = 'Trial sheet 17: two drops of carmine';
    const phrase = 'We pulled a comb across the bath';
    const image = 'Marbling comb study in carmine';
    // Exercise a product-owned download outside public/ in this copy only.
    writeFileSync(`${cwd}/src/content/articles/marbling.txt`, document);
    writeFileSync(
      `${cwd}/src/pages/[id].txt.js`,
      `import { existsSync, readFileSync } from 'node:fs';
       import { getCollection } from 'astro:content';
       export async function getStaticPaths() {
         const entries = await getCollection('articles');
         return entries.flatMap(({ id }) => {
           const file = 'src/content/articles/' + id + '.txt';
           return existsSync(file) ? [{ params: { id }, props: { file } }] : [];
         });
       }
       export const GET = ({ props }) => new Response(readFileSync(props.file));`,
    );
    let previousLatest;
    for (const time of [fixtureTime, boundary, after, fixtureTime]) {
      const files = build(cwd, mode, time);
      absent(files, 'Speckled amber overrun', 'We saved the trimmed edges', '/articles/offcuts/');
      assert.ok(!files.has('/articles/offcuts/index.html'));
      const visible = time !== fixtureTime;
      assert.equal(files.has('/articles/marbling/index.html'), visible, time);
      assert.equal(files.has('/marbling.txt'), visible, time);
      if (!visible) {
        absent(files, phrase, image, document, 'Carmine tide ledger', '/articles/marbling/');
        const archive = load(files.get('/archive/index.html'));
        const latest = archive('ol[aria-label="Articles"] h2 a').first().attr('href');
        assert.ok(latest);
        previousLatest ??= latest;
        assert.equal(latest, previousLatest);
        continue;
      }
      const detail = files.get('/articles/marbling/index.html');
      assert.ok(detail.includes(phrase));
      assert.ok(files.get(load(detail)('article img').attr('src')).includes(image));
      assert.equal(files.get('/marbling.txt').toString(), document);
      for (const path of ['/', '/archive/', '/authors/jo/', '/topics/ink/', '/topics/paper/']) {
        assert.ok(files.get(`${path}index.html`).includes('href="/articles/marbling/"'), path);
      }
      const proofing = load(files.get('/articles/proofing/index.html'));
      assert.equal(proofing('nav[aria-label="Related articles"] a[href="/articles/marbling/"]').length, 1);
      const neighbor = load(files.get(`${previousLatest}index.html`));
      assert.equal(neighbor('a[rel=prev]').attr('href'), '/articles/marbling/');
      assert.equal(load(detail)('a[rel=next]').attr('href'), previousLatest);
      if (mode === 'production') assert.ok(files.get('/sitemap-0.xml').includes('/articles/marbling/'));
    }
  });

  test(`${mode} removes the project, reverse links and transformed cover together`, t => {
    const cwd = copy(t, 'portfolio');
    const source = `${cwd}/src/content/projects/cinder`;
    const draft = readFileSync(`${source}/index.md`, 'utf8');
    const before = build(cwd, mode);
    assert.match(draft, /draft: true/);
    writeFileSync(`${source}/index.md`, draft.replace('draft: true', 'draft: false'));
    const visible = build(cwd, mode);
    const project = load(visible.get('/projects/cinder/index.html'));
    const phrase = 'Private proof for the kiln ledger.';
    assert.ok(project('main').text().includes(phrase));
    const transformed = visible.get(project('main img').attr('src'));
    const original = readFileSync(`${source}/embers.png`);
    assert.ok(transformed.length && !transformed.equals(original));
    assert.ok(visible.get('/services/binding/index.html').includes('href="/projects/cinder/"'));
    writeFileSync(`${source}/index.md`, draft);
    for (const hidden of [before, build(cwd, mode)]) {
      assert.ok(!hidden.has('/projects/cinder/index.html'));
      absent(hidden, phrase, 'Cinder notebook', '/projects/cinder/', original, transformed);
      const binding = load(hidden.get('/services/binding/index.html'));
      assert.match(binding('meta[name=robots]').attr('content'), /noindex/);
      assert.equal(binding('link[rel=canonical]').length, 0);
      if (mode === 'production') assert.ok(!hidden.get('/sitemap-0.xml').includes('/services/binding/'));
    }
  });
}

test('invalid article dates fail with the record and field even before publication', t => {
  const cwd = copy(t, 'editorial');
  const path = `${cwd}/src/content/articles/marbling.md`;
  const source = readFileSync(path, 'utf8');
  assert.ok(source.includes(boundary));
  writeFileSync(path, source.replace(boundary, '2099-02-29T00:00:00Z'));
  build(cwd, 'preview', fixtureTime, /marbling.*published: Invalid ISO datetime/s);
  writeFileSync(path, source.replace(boundary, `${boundary}"\nupdated: "${fixtureTime}`));
  build(cwd, 'preview', fixtureTime, /marbling.*updated cannot precede published/s);
});
