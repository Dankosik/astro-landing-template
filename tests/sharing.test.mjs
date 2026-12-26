import assert from 'node:assert/strict';
import { globSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { load } from 'cheerio';
import sharp from 'sharp';
import { examples, products } from './products.ts';

async function checkArtwork($, root, route) {
  const image = $('head meta[property="og:image"]');
  const card = $('head meta[name="twitter:card"]');
  assert.equal(card.length, 1, route);
  if (!image.length) {
    assert.equal(card.attr('content'), 'summary', route);
    assert.equal($('meta[property^="og:image:"]').length, 0, route);
    return;
  }
  assert.equal(image.length, 1, route);
  assert.equal(card.attr('content'), 'summary_large_image', route);
  const url = URL.parse(image.attr('content'));
  assert.equal(url?.origin, 'https://landing.example', `${route} requires an absolute local og:image`);
  const file = decodeURIComponent(url.pathname.slice(1));
  const source = `${route} → ${file}`;
  assert.ok(globSync('**/*', { cwd: root }).includes(file), `${source} missing artwork`);
  let info;
  try {
    const asset = sharp(join(root, file));
    info = await asset.metadata();
    // Read all pixels. A truncated file can still have a valid header.
    await asset.raw().toBuffer();
  } catch (cause) {
    throw new Error(`${source} cannot decode artwork`, { cause });
  }
  const formats = { jpeg: /\.jpe?g$/i, png: /\.png$/i };
  assert.ok(formats[info.format]?.test(file), `${source} invalid artwork format`);
  for (const field of ['width', 'height', 'alt']) {
    const tag = $(`head meta[property="og:image:${field}"]`);
    const message = `${source} og:image:${field}`;
    assert.equal(tag.length, 1, message);
    const value = tag.attr('content');
    if (field === 'alt') assert.ok(value?.trim(), message);
    else assert.equal(value, String(info[field]), message);
  }
}

for (const { name, root } of [...products, ...examples]) {
  for (const mode of ['preview', 'production']) {
    test(`${name} ${mode} sharing agrees with discovery and local artwork`, async () => {
      const build = `${root}/${mode}`;
      const pages = globSync('**/*.html', { cwd: build });
      assert.ok(pages.length, build);
      for (const file of pages) {
        const $ = load(readFileSync(join(build, file), 'utf8'));
        const canonical = $('link[rel~=canonical]').attr('href');
        if (!canonical) {
          const discovery = $(
            'meta[property^="og:"], meta[name^="twitter:"], script[type="application/ld+json"]',
          );
          assert.equal(discovery.length, 0, file);
          continue;
        }
        const route = new URL(canonical).pathname;
        assert.equal($('head meta[property="og:type"]').attr('content'), 'website', route);
        assert.equal($('head meta[property="og:url"]').attr('content'), canonical, route);
        assert.equal($('head meta[property="og:title"]').attr('content'), $('title').text(), route);
        assert.equal(
          $('head meta[property="og:description"]').attr('content'),
          $('meta[name=description]').attr('content'),
          route,
        );
        await checkArtwork($, build, route);
      }
    });
  }
}

test('missing, corrupt and inconsistent artwork identifies its page', async t => {
  const root = mkdtempSync(join(tmpdir(), 'sharing-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const $ = load(`
    <meta name="twitter:card" content="summary_large_image">
    <meta property="og:image" content="https://landing.example/card.png">
    <meta property="og:image:width" content="2">
    <meta property="og:image:height" content="1">
    <meta property="og:image:alt" content="A blue stripe">
  `);
  const check = () => checkArtwork($, root, '/about/');
  await assert.rejects(check, /about\/.*card\.png missing artwork/);
  const png = await sharp({ create: { width: 2, height: 1, channels: 3, background: 'blue' } })
    .png()
    .toBuffer();
  const file = join(root, 'card.png');
  writeFileSync(file, png.subarray(0, -20));
  await assert.rejects(check, /about\/.*card\.png cannot decode artwork/);
  writeFileSync(file, png);
  await check();
  $('meta[property="og:image:width"]').attr('content', '3');
  await assert.rejects(check, /about\/.*card\.png og:image:width/);
  $('meta[property="og:image:width"]').attr('content', '2');
  await sharp(png).jpeg().toFile(join(root, 'photo.jpg'));
  $('meta[property="og:image"]').attr('content', 'https://landing.example/photo.jpg');
  await check();
});
