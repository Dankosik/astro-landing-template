import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { load } from 'cheerio';
import sharp from 'sharp';
import { examples, products } from './products.ts';
import { checkArtwork, registerSharing } from './sharing.mjs';

for (const product of [...products, ...examples]) {
  if (product.name !== 'site') registerSharing(product);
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
