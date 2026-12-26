import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { load } from 'cheerio';

for (const mode of ['preview', 'production']) {
  test(`Clear Hour ${mode} uses its own theme and booking link without media or scripts`, () => {
    const root = `.checks/text/${mode}`;
    for (const file of globSync('**/*.*', { cwd: root })) {
      assert.match(file, /\.(?:html|css|txt|xml)$/, file);
      const content = readFileSync(`${root}/${file}`, 'utf8');
      if (file.endsWith('.html'))
        assert.equal(load(content)('script, img, picture, video, audio').length, 0, file);
      if (file.endsWith('.css')) assert.doesNotMatch(content, /@font-face/i, file);
    }

    const $ = load(readFileSync(`${root}/index.html`, 'utf8'));
    assert.match($('main').text(), /Clear Hour/);
    assert.equal($('main a[href="https://booking.example/intro"]').text().trim(), 'Book an introduction');
    const css = $('link[rel=stylesheet]').attr('href');
    assert.ok(css);
    assert.match(readFileSync(root + css, 'utf8'), /\.bg-green-900\b/);
  });
}
