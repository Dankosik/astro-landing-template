import { expect, test } from '@playwright/test';
import { servers } from './servers';

test('caption markup round-trips through JSON-LD without creating nodes or running code', async ({
  page,
}) => {
  const media = servers.find(server => server.name === 'media' && server.mode === 'production');
  if (!media) throw new Error('Missing media production server');
  await page.route(
    url => url.origin !== media.origin,
    route => route.abort(),
  );
  expect((await page.goto(media.origin))?.status()).toBe(200);
  const caption = '</script><script>window.injected=true</script><img id="injected">';
  await expect(page.locator('details code')).toHaveText(caption);
  await expect(page.locator('script')).toHaveCount(1);
  const data = await page
    .locator('head script[type="application/ld+json"]')
    .evaluate((el): unknown => JSON.parse(el.textContent));
  expect(data).toHaveProperty('description', expect.stringContaining(caption));
  await expect(page.locator('#injected')).toHaveCount(0);
  expect(await page.evaluate(() => 'injected' in window)).toBe(false);
});
