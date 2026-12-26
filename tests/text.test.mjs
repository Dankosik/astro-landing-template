import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { load } from 'cheerio';

for (const mode of ['preview', 'production']) {
  const root = `.checks/text/${mode}`;
  test(`Clear Hour ${mode} uses its own theme without media or scripts`, () => {
    for (const file of globSync('**/*.*', { cwd: root })) {
      assert.match(file, /\.(?:html|css|txt|xml)$/, file);
      const content = readFileSync(`${root}/${file}`, 'utf8');
      if (file.endsWith('.html'))
        assert.equal(load(content)('script, img, picture, video, audio').length, 0, file);
      if (file.endsWith('.css')) assert.doesNotMatch(content, /@font-face/i, file);
    }

    const $ = load(readFileSync(`${root}/index.html`, 'utf8'));
    assert.match($('main').text(), /Clear Hour/);
    const css = $('link[rel=stylesheet]').attr('href');
    assert.ok(css);
    assert.match(readFileSync(root + css, 'utf8'), /\.bg-green-900\b/);
  });

  for (const name of ['Book an introduction', 'Schedule an introduction']) {
    test(`Clear Hour ${mode} links “${name}” to the introduction`, () => {
      const $ = load(readFileSync(`${root}/index.html`, 'utf8'));
      const links = $('main a')
        .toArray()
        .filter(link => $(link).text().trim() === name);
      assert.equal(links.length, 1, `Expected one “${name}” link`);
      assert.equal($(links[0]).attr('href'), 'https://booking.example/intro', name);
    });
  }
}
