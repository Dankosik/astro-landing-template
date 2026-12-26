import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { test } from 'node:test';
import { checkLinks, checkPages, page, records } from './content.mjs';
import { fixtureTime, modes, products } from './products.ts';

const editorial = products.find(product => product.name === 'editorial');
const portfolio = products.find(product => product.name === 'portfolio');
const listing = 'main ol[aria-label="Articles"] a';

function neighbors($, path, label, paths, index) {
  const nav = `nav[aria-label="${label}"]`;
  checkLinks($, path, `${nav} a[rel=prev]`, index ? [paths[index - 1]] : []);
  checkLinks($, path, `${nav} a[rel=next]`, paths.slice(index + 1, index + 2));
}

function checkJournal({ source, root }, mode) {
  const build = join(root, mode);
  // The journal requires second-precision UTC timestamps. Their lexical order
  // gives an independent cutoff, including the instant itself.
  const articles = records(source, 'articles/*.md')
    .filter(article => !article.draft && article.published <= fixtureTime)
    .sort((a, b) => b.published.localeCompare(a.published) || (a.id < b.id ? -1 : 1));
  const articlePath = ({ id }) => `/articles/${id}/`;
  const paths = articles.map(articlePath);
  checkPages(build, 'articles', paths);
  const home = page(build, '/');
  checkLinks(home, '/', listing, paths.slice(0, 2));
  const archive = Array.from({ length: Math.max(1, Math.ceil(paths.length / 2)) }, (_, i) =>
    i ? `/archive/${i + 1}/` : '/archive/',
  );
  checkPages(build, 'archive', archive);
  archive.forEach((path, i) => {
    const $ = page(build, path);
    checkLinks($, path, listing, paths.slice(2 * i, 2 * i + 2));
    neighbors($, path, 'Archive pages', archive, i);
  });

  function group(section, label, includes) {
    const entries = records(source, `${section}/*.json`);
    const urls = entries.map(({ id }) => `/${section}/${id}/`);
    checkPages(build, section, urls);
    checkLinks(home, '/', `nav[aria-label="${label}"] a`, urls, false);
    entries.forEach(({ id, name }, i) => {
      const $ = page(build, urls[i], name);
      checkLinks($, urls[i], listing, articles.filter(article => includes(article, id)).map(articlePath));
    });
    return urls;
  }
  const authors = group('authors', 'Authors', (article, id) => article.author === id);
  const topics = group('topics', 'Topics', (article, id) => article.topics.includes(id));
  articles.forEach((article, i) => {
    const path = paths[i];
    const $ = page(build, path, article.title);
    const author = `/authors/${article.author}/`;
    const tags = article.topics.map(id => `/topics/${id}/`);
    assert.ok(authors.includes(author), `${path} unknown author ${author}`);
    for (const tag of tags) assert.ok(topics.includes(tag), `${path} unknown topic ${tag}`);
    checkLinks($, path, 'article header a[rel=author]', [author]);
    checkLinks($, path, 'article header a[rel=tag]', tags);
    const related = (article.related ?? []).map(id => `/articles/${id.trim()}/`);
    checkLinks(
      $,
      path,
      'nav[aria-label="Related articles"] a',
      related.filter(url => paths.includes(url)),
    );
    neighbors($, path, 'Adjacent articles', paths, i);
  });
}

function checkPortfolio({ source, root }, mode) {
  const build = join(root, mode);
  const folder = file => basename(dirname(file));
  const services = records(source, 'services/*/index.md', folder);
  const projects = records(source, 'projects/*/index.md', folder).filter(project => !project.draft);
  const people = records(source, 'specialists/*.json');
  const projectPath = ({ id }) => `/projects/${id}/`;
  const servicePaths = services.map(({ id }) => `/services/${id}/`);
  const paths = projects.map(projectPath);
  checkPages(build, 'projects', paths);
  checkPages(build, 'services', servicePaths);
  checkPages(build, 'specialists', []);
  const home = page(build, '/');
  checkLinks(home, '/', '#services a', servicePaths, false);
  checkLinks(home, '/', '#projects a', paths, false);
  services.forEach(({ id, title }, i) => {
    const path = servicePaths[i];
    const $ = page(build, path, title);
    const work = projects.filter(project => project.services.includes(id)).map(projectPath);
    checkLinks($, path, '#projects a', work.length ? work : ['/#projects'], false);
  });
  projects.forEach((project, i) => {
    const path = paths[i];
    const $ = page(build, path, project.title);
    const links = project.services.map(id => `/services/${id}/`);
    for (const link of links) assert.ok(servicePaths.includes(link), `${path} unknown service ${link}`);
    checkLinks($, path, '#services a', links);
    checkLinks($, path, '#specialists a', []);
    const credits = project.specialists.map(id => {
      const person = people.find(item => item.id === id);
      assert.ok(person, `${path} unknown specialist ${id}`);
      return [person.name.trim(), person.role.trim()];
    });
    const actual = $('#specialists li')
      .toArray()
      .map(node => [$(node).find('strong').text().trim(), $(node).find('span').text().trim()]);
    assert.deepEqual(actual, credits, `${path} specialists ${project.specialists.join(', ')}`);
  });
}

for (const mode of modes) {
  test(`editorial ${mode} pages and listings match source records`, () => checkJournal(editorial, mode));
  test(`portfolio ${mode} pages and credits match source records`, () => checkPortfolio(portfolio, mode));
}

test('a record due now cannot disappear from all views together', t => {
  const source = mkdtempSync(join(tmpdir(), 'journal-'));
  t.after(() => rmSync(source, { recursive: true, force: true }));
  cpSync(join(editorial.source, 'content'), join(source, 'content'), { recursive: true });
  // Keep the entire build (including its internally consistent sitemap) intact.
  writeFileSync(
    join(source, 'content/articles/due-now.md'),
    `---
title: A fresh impression
summary: A boundary control.
author: jo
topics: [paper]
published: "${fixtureTime}"
---
`,
  );
  assert.throws(() => checkJournal({ ...editorial, source }, 'production'), /emitted pages[\s\S]*due-now/);
});

function corrupt(t, product, path, change) {
  const root = mkdtempSync(join(tmpdir(), 'listing-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const build = join(root, 'production');
  cpSync(join(product.root, 'production'), build, { recursive: true });
  const $ = page(build, path);
  change($);
  writeFileSync(join(build, path, 'index.html'), $.html());
  return { ...product, root };
}

test('archive omission and cross-page repetition report the broken listing', t => {
  const missing = corrupt(t, editorial, '/archive/', $ => $(listing).first().remove());
  assert.throws(() => checkJournal(missing, 'production'), /\/archive\/ main ol[\s\S]*\/articles\//);
  const first = page(join(editorial.root, 'production'), '/archive/')(listing).first();
  const repeated = corrupt(t, editorial, '/archive/2/', $ => $(listing).first().after(first));
  assert.throws(() => checkJournal(repeated, 'production'), /\/archive\/2\/ main ol[\s\S]*\/articles\//);
});

test('a wrong inverse link and a hidden recommendation identify their source and target', t => {
  const wrong = corrupt(t, portfolio, '/services/press/', $ =>
    $('#projects a').first().attr('href', '/projects/harbour/'),
  );
  assert.throws(() => checkPortfolio(wrong, 'production'), /\/services\/press\/[\s\S]*harbour/);
  const hidden = corrupt(t, editorial, '/articles/proofing/', $ =>
    $('nav[aria-label="Related articles"] a').first().attr('href', '/articles/offcuts/'),
  );
  assert.throws(() => checkJournal(hidden, 'production'), /\/articles\/proofing\/[\s\S]*offcuts/);
});
