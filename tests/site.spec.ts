import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('the HTTP host controls indexing, including non-HTML resources', async ({ request }) => {
  for (const path of ['/', '/printing/', '/high-pass.svg']) {
    const preview = await request.get(path);
    expect(preview.status()).toBe(200);
    expect(preview.headers()['x-robots-tag']).toContain('noindex');
    const url = 'http://127.0.0.1:4392' + path;
    const production = await request.get(url, { headers: { Host: 'landing.example' } });
    expect(production.status()).toBe(200);
    expect(production.headers()['x-robots-tag']).toBeUndefined();
    expect(production.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
    const other = await request.get(url, { headers: { Host: 'other.example' } });
    expect(other.headers()['x-robots-tag']).toContain('noindex');
  }
});

test('missing resources and the error document return an uncached 404', async ({ request }) => {
  for (const path of ['/unknown/', '/404.html', '/_astro/missing.js']) {
    const response = await request.get(path);
    expect(response.status()).toBe(404);
    expect(response.headers()['cache-control']).toBe('no-store');
    expect(response.headers()['x-robots-tag']).toContain('noindex');
    expect(await response.text()).toContain('Page not found');
  }
});

test('the primary action and navigation work with JavaScript off', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Download print' })).toBeFocused();
  const download = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  const file = await download;
  expect(file.suggestedFilename()).toBe('high-pass.svg');
  expect(readFileSync(await file.path())).toEqual(readFileSync('public/high-pass.svg'));
  await page.getByRole('link', { name: 'Print guide' }).click();
  await expect(page.getByRole('heading', { name: 'Print guide' })).toBeVisible();
  await page.close();
});

test('pages fit small and large viewports with only successful local resources', async ({ page, baseURL }) => {
  const problems: string[] = [];
  page.on('request', request => {
    if (new URL(request.url()).origin !== baseURL || request.resourceType() === 'script') {
      problems.push(request.url());
    }
  });
  page.on('requestfailed', request => problems.push(request.url()));
  page.on('console', message => {
    if (message.type() === 'error') problems.push(message.text());
  });
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    for (const path of ['/', '/printing/', '/privacy/']) {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      expect(await page.evaluate(() => [...document.images].every(img => img.naturalWidth > 0))).toBe(true);
    }
  }
  expect(problems).toEqual([]);
});

test('sample pages pass automated accessibility checks', async ({ page }) => {
  for (const path of ['/', '/printing/', '/privacy/', '/missing/']) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const audit = await new AxeBuilder({ page }).analyze();
    expect(audit.violations, path).toEqual([]);
  }
});
