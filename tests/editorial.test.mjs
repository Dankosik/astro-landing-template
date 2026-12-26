import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { load } from 'cheerio';
import { modes } from './products.ts';

for (const mode of modes) {
  test(`editorial ${mode} shows article facts and links each section, including repeated headings`, () => {
    const read = path => load(readFileSync(`.checks/editorial/${mode}/${path}/index.html`, 'utf8'));
    const $ = read('articles/proofing');
    const header = $('article header');
    assert.equal(header.find('a[rel=author]').text().trim(), 'Mira Penn');
    assert.deepEqual(
      header
        .find('time')
        .toArray()
        .map(node => node.attribs.datetime),
      ['2025-05-04T09:00:00Z', '2025-05-08T11:00:00Z'],
    );
    assert.deepEqual(
      $('nav[aria-label=Contents] a')
        .toArray()
        .map(node => decodeURIComponent(node.attribs.href)),
      ['#section-content', '#section-бумага', '#section-content-1'],
    );
    assert.equal($('article img[alt="Blue mountain peaks beneath a red sun"]').length, 1);
    const binding = read('topics/binding');
    assert.equal(binding('h1').text(), 'Binding');
    assert.match(binding('meta[name=robots]').attr('content'), /noindex/);
    assert.equal(binding('link[rel=canonical]').length, 0);
  });
}
