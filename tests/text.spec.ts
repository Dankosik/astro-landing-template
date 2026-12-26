import { expect, test } from '@playwright/test';
import { servers } from './servers';

test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 850 } });

for (const { mode, origin } of servers.filter(server => server.name === 'text')) {
  test(`text ${mode} uses system type and a native booking link`, async ({ page }) => {
    const destination = 'https://booking.example/intro';
    const unexpected: string[] = [];
    await page.route(
      target => target.origin !== origin,
      async route => {
        if (route.request().url() === destination && route.request().isNavigationRequest()) {
          await route.fulfill({ contentType: 'text/plain', body: 'Test destination' });
        } else {
          unexpected.push(route.request().url());
          await route.abort();
        }
      },
    );
    page.on('request', request => {
      if (['font', 'image'].includes(request.resourceType())) unexpected.push(request.url());
    });
    expect((await page.goto(`${origin}/404.html`))?.status()).toBe(404);
    await page.goto(origin);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    const action = page.getByRole('link', { name: 'Book an introduction' });
    await expect(action).toBeFocused();
    await expect(action).toBeInViewport();
    await expect(action).toHaveAttribute('href', destination);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(destination);
    await expect(page.locator('body')).toHaveText('Test destination');
    expect(unexpected).toEqual([]);
  });
}
