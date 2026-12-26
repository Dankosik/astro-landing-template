import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { exampleServers, productServer, servers } from './servers';

for (const server of [...servers, ...exampleServers]) {
  for (const path of server.dialogs ?? []) {
    test(`${server.name} ${server.mode} ${path} opens the declared dialogs on mobile`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.route(
        target => target.origin !== server.origin,
        route => route.abort(),
      );
      expect((await page.goto(server.origin + path))?.status()).toBe(200);
      const links = await page.locator('a[href][data-dialog]').all();
      expect(links.length).toBeGreaterThan(0);
      for (const link of links) {
        await expect(link).toHaveAttribute('aria-haspopup', 'dialog');
        const dialog = page.locator('dialog:modal');
        const close = dialog.locator('button[data-close]');
        for (const keyboard of [true, false]) {
          if (keyboard) await link.press('Enter');
          else await link.click();
          await expect(dialog).toHaveJSProperty('id', await link.getAttribute('data-dialog'));
          await expect(close).toBeFocused();
          if (keyboard) await page.keyboard.press('Escape');
          else await close.click();
          await expect(dialog).toHaveCount(0);
          await expect(link).toBeFocused();
        }
      }
    });
  }
}

const { origin } = productServer('dialog', 'production');
const triggers = [
  { path: '/', name: 'What happens on a visit?', id: 'visit', title: 'The site visit' },
  { path: '/', name: 'Check the price', id: 'price', title: 'Garden planning fees' },
  { path: '/', name: 'Review the visit plan', id: 'visit', title: 'The site visit' },
  { path: '/other/', name: 'View fees', id: 'price', title: 'Garden planning fees' },
] as const;

test('each opener restores focus on Escape and explicit close, including the second presentation', async ({
  page,
}) => {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  page.on('request', request => {
    if (
      new URL(request.url()).origin !== origin ||
      !['document', 'stylesheet', 'script'].includes(request.resourceType())
    )
      problems.push(request.url());
  });
  for (const path of ['/', '/other/']) {
    const response = await page.goto(origin + path);
    expect(response?.headers()['content-security-policy']).toContain("script-src 'self'");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
    for (const trigger of triggers.filter(t => t.path === path)) {
      const link = page.getByRole('link', { name: trigger.name });
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused();
      await expect(link).toHaveAttribute('aria-haspopup', 'dialog');
      for (const keyboard of [true, false]) {
        if (keyboard) await page.keyboard.press('Enter');
        else await link.click();
        const dialog = page.getByRole('dialog', { name: trigger.title });
        await expect(dialog).toBeVisible();
        await expect(page.locator('dialog:modal')).toHaveCount(1);
        const close = dialog.getByRole('button', { name: path === '/' ? 'Close' : 'Back to club' });
        await expect(close).toBeFocused();
        await page.locator('.skip-link').evaluate(el => el.focus());
        await expect(close).toBeFocused();
        if (keyboard) {
          expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
          await page.keyboard.press('Escape');
        } else await close.click();
        await expect(page.locator('dialog[open]')).toHaveCount(0);
        await expect(link).toBeFocused();
      }
    }
  }
  expect(problems).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])).toEqual([
    0,
    0,
    '',
  ]);
});

test('a long note scrolls by keyboard with enlarged text and reduced motion on a narrow screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${productServer('dialog', 'preview').origin}/`);
  await page.locator('html').evaluate(el => {
    el.style.fontSize = '200%';
  });
  const link = page.getByRole('link', { name: triggers[0].name });
  await link.press('Enter');
  const dialog = page.getByRole('dialog', { name: triggers[0].title });
  const close = dialog.getByRole('button', { name: 'Close' });
  await expect(close).toBeFocused();
  await expect(close).toBeInViewport({ ratio: 1 });
  expect(
    await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight > el.clientHeight),
  ).toBe(true);
  expect(await page.evaluate(() => document.getAnimations().some(a => a.playState === 'running'))).toBe(
    false,
  );
  const scrollY = await page.evaluate(() => window.scrollY);
  await page.keyboard.press('End');
  await expect(dialog.locator('p').last()).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
  await page.keyboard.press('Escape');
  await expect(link).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(close).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Enter');
  await expect(link).toBeFocused();
});

test('the close button remains reachable at 2× Chromium pinch zoom', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${origin}/`);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 });
  expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(2);
  const link = page.getByRole('link', { name: triggers[0].name });
  await link.press('Enter');
  const close = page.getByRole('button', { name: 'Close' });
  await expect(close).toBeFocused();
  await expect
    .poll(() =>
      close.evaluate(button => {
        const bounds = button.getBoundingClientRect();
        const viewport = window.visualViewport;
        return (
          viewport &&
          bounds.left >= viewport.offsetLeft &&
          bounds.right <= viewport.offsetLeft + viewport.width &&
          bounds.top >= viewport.offsetTop &&
          bounds.bottom <= viewport.offsetTop + viewport.height
        );
      }),
    )
    .toBe(true);
  await page.keyboard.press('Enter');
  await expect(link).toBeFocused();
});

for (const mode of ['disabled', 'blocked', 'unsupported', 'cancelled']) {
  test.describe(mode, () => {
    test.use({ javaScriptEnabled: mode !== 'disabled' });
    test('each link navigates to the same complete note without enhancement', async ({ page }) => {
      let blocked = false;
      if (mode === 'blocked')
        await page.route('**/*.js', route => {
          blocked = true;
          return route.abort();
        });
      if (mode === 'unsupported')
        await page.addInitScript(() => {
          Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
        });
      for (const { path, name, id, title } of triggers) {
        await page.goto(origin + path);
        const text = await page.locator(`dialog#${id} p`).allTextContents();
        expect(text.length).toBeGreaterThan(0);
        if (mode === 'cancelled')
          await page.locator(`dialog#${id}`).evaluate(el => {
            el.addEventListener('beforetoggle', event => event.preventDefault(), { once: true });
          });
        await page.getByRole('link', { name }).press('Enter');
        await expect(page).toHaveURL(`${origin}/notes/#${id}`);
        await expect(page.getByRole('heading', { name: title })).toBeInViewport();
        await expect(page.locator(`section#${id} p`)).toHaveText(text);
      }
      if (mode === 'blocked') expect(blocked).toBe(true);
    });
  });
}

test('FAQ and text-only product use no dialog assets or permissions', async ({ page }) => {
  const text = servers.find(s => s.name === 'text' && s.mode === 'production');
  if (!text) throw new Error('Missing text product');
  const scripts: string[] = [];
  page.on('request', request => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });
  for (const url of [`${text.origin}/`, `${origin}/faq/`]) {
    const response = await page.goto(url);
    expect(response?.headers()['content-security-policy']).toContain("script-src 'none'");
    await expect(page.locator('dialog,script')).toHaveCount(0);
    expect(
      await page.evaluate(() =>
        Array.from(document.styleSheets, sheet =>
          Array.from(sheet.cssRules, rule => rule.cssText).join(''),
        ).join(''),
      ),
    ).not.toContain('dialog');
  }
  await page.locator('summary').press('Enter');
  await expect(page.locator('details p')).toBeVisible();
  expect(scripts).toEqual([]);
  await page.getByRole('link', { name: 'Garden plans' }).click();
  await expect(page).toHaveURL(`${origin}/`);
  expect(scripts).toHaveLength(1);
});
