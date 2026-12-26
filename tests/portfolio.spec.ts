import { expect, type Page, test } from '@playwright/test';
import { modes } from './products';
import { serverFor } from './servers';

test.use({ javaScriptEnabled: false });

async function follow(page: Page, href: string) {
  const target = page.locator(`main a[href="${href}"]`);
  const count = await page.locator('a').count();
  for (let i = 0; i < count; i++) {
    await page.keyboard.press('Tab');
    if (await target.evaluate(link => link.matches(':focus'))) break;
  }
  await expect(target).toBeFocused();
  await expect(target).toBeInViewport();
  await expect(target).not.toHaveCSS('outline-style', 'none');
  const title = await target.innerText();
  const destination = new URL(href, page.url());
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(destination.href);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
}

for (const mode of modes) {
  const { origin } = serverFor('portfolio', mode);
  for (const width of [320, 1440]) {
    test(`portfolio ${mode} keyboard round trip without scripts at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 850 });
      const service = '/services/press/';
      const project = '/projects/peaks/';
      await page.goto(origin + service);
      await follow(page, project);
      const proof = page.getByAltText('Blue mountain peaks beneath a red sun');
      await proof.scrollIntoViewIfNeeded();
      await proof.evaluate((img: HTMLImageElement) => img.decode());
      for (const align of ['left', 'center', 'right']) {
        await expect(page.locator(`th[data-align="${align}"]`)).toHaveCSS('text-align', align);
      }
      await follow(page, service);
    });
  }
}
