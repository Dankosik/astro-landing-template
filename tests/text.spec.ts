import { expect, type Page, test } from '@playwright/test';
import { serverFor, servers } from './servers';

test.use({ javaScriptEnabled: false });

const destination = 'https://booking.example/intro';

test('the focused skip link stays readable on a dark page', async ({ page }) => {
  await page.goto(serverFor('text', 'production').origin);
  await page.locator('body').evaluate(body => {
    body.style.backgroundColor = '#101010';
    body.style.color = 'white';
  });
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  const colors = await skip.evaluate(link => {
    const { color, backgroundColor } = getComputedStyle(link);
    return { color, backgroundColor };
  });
  expect(colors.color).not.toBe(colors.backgroundColor);
});

async function isolate(page: Page, origin: string) {
  const unexpected: string[] = [];
  await page.context().route(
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
    if (['font', 'image', 'script'].includes(request.resourceType())) unexpected.push(request.url());
  });
  return unexpected;
}

for (const { mode, origin } of servers.filter(server => server.name === 'text')) {
  for (const name of ['Book an introduction', 'Schedule an introduction']) {
    for (const [input, width] of [
      ['keyboard', 390],
      ['keyboard', 1440],
      ['pointer', 390],
    ] as const) {
      test(`text ${mode} “${name}” navigates by ${input} at ${width}px`, async ({ page }) => {
        const unexpected = await isolate(page, origin);
        await page.setViewportSize({ width, height: 850 });
        await page.goto(origin);
        const main = page.getByRole('main');
        const action = main.getByRole('link', { name, exact: true });
        await expect(action).toBeVisible();
        await expect(action).toHaveAttribute('href', destination);
        if (input === 'keyboard') {
          await page.keyboard.press('Tab');
          await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
          await page.keyboard.press('Enter');
          await expect(main).toBeFocused();
          for (const _ of await main.getByRole('link').all()) {
            await page.keyboard.press('Tab');
            if (await action.evaluate(link => link.matches(':focus'))) break;
          }
          await expect(action).toBeFocused();
          await expect(action).toBeInViewport({ ratio: 1 });
          await expect(action).not.toHaveCSS('outline-style', 'none');
          await page.keyboard.press('Enter');
        } else {
          await action.click();
        }
        await expect(page).toHaveURL(destination);
        await expect(page.locator('body')).toHaveText('Test destination');
        expect(unexpected).toEqual([]);
      });
    }
  }

  test(`text ${mode} uses system type and links to the review and office hours`, async ({ page }) => {
    const unexpected = await isolate(page, origin);
    expect((await page.goto(`${origin}/404.html`))?.status()).toBe(404);
    await page.goto(origin);
    await expect(page.locator('body')).toHaveCSS('font-family', /system-ui/);
    await page.getByRole('link', { name: 'What happens in a review?' }).click();
    await expect(page).toHaveURL(`${origin}/#session.details`);
    await expect(page.locator('h2:target')).toHaveText('Your calendar review');
    await expect(page.locator('h2:target')).toBeInViewport();
    await page.getByRole('link', { name: 'Check our office hours (text file)' }).click();
    await expect(page).toHaveURL(`${origin}/availability.txt`);
    await expect(page.locator('body')).toContainText('Tuesday and Thursday');
    expect(unexpected).toEqual([]);
  });
}
