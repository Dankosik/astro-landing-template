import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { load } from 'cheerio';
import sharp from 'sharp';
import { requireOutput } from './output.ts';
import { modes } from './products.ts';

export async function checkArtwork($, root, route) {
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

export function registerSharing(product) {
  const { name, root } = product;
  for (const mode of modes) {
    test(`${name} ${mode} sharing agrees with discovery and local artwork`, async () => {
      const build = `${root}/${mode}`;
      requireOutput(product, mode, build);
      for (const file of globSync('**/*.html', { cwd: build })) {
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
