import { expect, type Locator, type Page, test } from '@playwright/test';
import { servers } from './servers';

test.use({ javaScriptEnabled: false });

async function follow(page: Page, link: Locator, path: string) {
  const target = new URL(path, page.url());
  await expect(link).toBeVisible();
  for (const _ of await page.getByRole('link').all()) {
    await page.keyboard.press('Tab');
    if (await link.evaluate(el => el.matches(':focus'))) break;
  }
  await expect(link).toBeFocused();
  await expect(link).toBeInViewport();
  await expect(link).not.toHaveCSS('outline-style', 'none');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(target.href);
}

for (const { mode, origin } of servers.filter(server => server.name === 'editorial')) {
  for (const width of [320, 1440]) {
    test(`editorial ${mode} reads across the archive and article by keyboard at ${width}px`, async ({
      page,
    }) => {
      const unexpected: string[] = [];
      await page.route(
        url => url.origin !== origin,
        async route => {
          unexpected.push(route.request().url());
          await route.abort();
        },
      );
      await page.setViewportSize({ width, height: 850 });
      await page.goto(origin);
      const main = page.getByRole('main');
      const heading = main.getByRole('heading', { level: 1 });
      const link = (name: string) => main.getByRole('link', { name, exact: true });
      await follow(page, page.locator('header a[href="/archive/"]'), '/archive/');
      await expect(heading).toHaveText('Archive');
      await follow(page, main.locator('a[rel=next]'), '/archive/2/');
      await expect(main).toContainText('Page 2 of');
      await follow(page, main.locator('a[rel=prev]'), '/archive/');
      await expect(main).toContainText('Page 1 of');
      const archive = main.locator('ol[aria-label=Articles] a');
      const firstTitle = await archive.first().innerText();
      const secondTitle = await archive.nth(1).innerText();
      const firstPath = await archive.first().evaluate((a: HTMLAnchorElement) => a.pathname);
      const secondPath = await archive.nth(1).evaluate((a: HTMLAnchorElement) => a.pathname);
      await follow(page, archive.first(), firstPath);
      await expect(heading).toHaveText(firstTitle);
      const older = main.locator('nav[aria-label="Adjacent articles"] a[rel=next]');
      await follow(page, older, secondPath);
      await expect(heading).toHaveText(secondTitle);
      await follow(page, page.locator('header a[href="/"]'), '/');
      await follow(page, link('Mira Penn'), '/authors/mira/');
      await expect(heading).toHaveText('Mira Penn');
      const proof = '/articles/proofing/';
      await follow(page, main.locator(`a[href="${proof}"]`), proof);
      await follow(page, link('Paper'), '/topics/paper/');
      await expect(heading).toHaveText('Paper');
      await follow(page, main.locator(`a[href="${proof}"]`), proof);
      await expect(main.getByRole('article')).toBeVisible();
      if (width === 320) {
        const html = page.locator('html');
        await html.evaluate(el => {
          el.style.fontSize = '200%';
        });
        await expect(html).toHaveCSS('font-size', '32px');
        expect(await html.evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(width);
      }
      const contents = main.getByRole('navigation', { name: 'Contents' });
      await follow(page, contents.getByRole('link', { name: 'Бумага' }), '#section-бумага');
      const section = main.locator('h2:target');
      await expect(section).toHaveText('Бумага');
      await expect(section).toBeFocused();
      await expect(section).toBeInViewport();
      for (const align of ['left', 'center', 'right']) {
        await expect(main.locator(`td[data-align=${align}]`).first()).toHaveCSS('text-align', align);
      }
      const related = main.getByRole('navigation', { name: 'Related articles' });
      const folds = related.locator('a[href="/articles/folds/"]');
      const title = await folds.innerText();
      await follow(page, folds, '/articles/folds/');
      await expect(heading).toHaveText(title);
      expect(unexpected).toEqual([]);
    });
  }
}
