import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { load } from 'cheerio';
import { documentMarkdown } from '../src/platform/markdown/document.ts';

const fileURL = new URL('./markdown/stress.md', import.meta.url);
const renderer = await documentMarkdown.createRenderer({ syntaxHighlight: false });

test('Markdown headings, contents and fragment links agree without claiming the skip target', async () => {
  const { code, metadata } = await renderer.render(readFileSync(fileURL, 'utf8'), { fileURL });
  const $ = load(code);
  assert.equal($('h1, #content, style, [style], script').length, 0);
  assert.deepEqual(
    metadata.headings.map(h => h.slug),
    ['section-content', 'section-бумага', 'section-content-1', 'footnote-label'],
  );
  for (const { slug } of metadata.headings) assert.equal($(`h2[id="${slug}"]`).length, 1, slug);
  for (const link of $('a[href^="#"]').toArray()) {
    const target = decodeURIComponent(link.attribs.href.slice(1));
    assert.equal($(`[id="${target}"]`).length, 1, target);
  }
  assert.equal($('[data-footnote-ref]').attr('aria-describedby'), 'footnote-label');
  assert.ok($('pre code').text().includes('blue-mountain-peaks'));
  for (const row of $('table').first().find('tr').toArray()) {
    assert.deepEqual(
      $(row)
        .children()
        .toArray()
        .map(cell => cell.attribs['data-align']),
      ['left', 'center', 'right'],
    );
  }
  assert.equal($('table').length, 2);
  assert.equal($('table').last().find('[data-align]').length, 0);
});

test('authors can locate and correct a body H1 or an unsized public image', async () => {
  await assert.rejects(renderer.render('# Proof', { fileURL }), /stress\.md.*H1.*##.*Proof/);
  await assert.rejects(
    renderer.render('![Proof](/proof.png)', { fileURL }),
    /stress\.md.*relative image path.*\/proof\.png.*dimensions/,
  );
});
