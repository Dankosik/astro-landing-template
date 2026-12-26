import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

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
