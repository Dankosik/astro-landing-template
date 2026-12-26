import { globSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type Response, test } from '@playwright/test';
import { checkSources, moduleReport, verifyModule } from './modules.ts';
import { requireOutput } from './output.ts';
import { expectations } from './products.ts';
import { exampleServers, serverFor, servers } from './servers';

const sites = [...servers, ...exampleServers];

async function visit(page: Page, server: (typeof sites)[number], path: string, status = 200) {
  const problems: string[] = [];
  const { origin, mode } = server;
  const url = new URL(path, origin).href;
  const { action, entries, sources, lazy } = expectations(server, mode, path);
  const scripts: Response[] = [];
  await page.route(
    target => target.origin !== origin,
    route => route.abort(),
  );
  page.on('request', request => {
    const type = request.resourceType();
    if (
      new URL(request.url()).origin !== origin ||
      (type === 'script' && !entries.length) ||
      ['fetch', 'xhr'].includes(type)
    ) {
      problems.push(`unexpected ${request.resourceType()} ${request.url()}`);
    }
  });
  page.on('requestfailed', request => problems.push(`${request.failure()?.errorText} ${request.url()}`));
  page.on('response', response => {
    if (response.ok() && response.request().resourceType() === 'script') scripts.push(response);
    if (response.status() < 400) return;
    if (response.url() === url && response.request().isNavigationRequest() && response.status() === status)
      return;
    problems.push(`HTTP ${response.status()} ${response.url()}`);
  });
  page.on('pageerror', error => problems.push(`exception: ${error.message}`));
  page.on('console', message => {
    if (message.type() !== 'error') return;
    if (
      status === 404 &&
      message.location().url === url &&
      message.text().startsWith('Failed to load resource: the server responded with a status of 404')
    )
      return;
    problems.push(message.text());
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', event => {
      console.error(`CSP ${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
  expect((await page.goto(url))?.status()).toBe(status);
  const forms = page.locator('form');
  await expect(forms).toHaveCount(Number(Boolean(action)));
  if (action) {
    await expect(forms).toHaveJSProperty('action', action);
    await expect(forms).toHaveJSProperty('method', 'post');
  }
  const report = moduleReport(server.root);
  const loaded = await Promise.all(
    scripts.map(async response => {
      const src = new URL(response.url()).pathname;
      return verifyModule(report.get(src), src, await response.body());
    }),
  );
  expect(loaded.flatMap(chunk => chunk.entry ?? []).sort(), `Loaded entries on ${url}`).toEqual(
    entries.sort(),
  );
  checkSources(loaded, [...entries, ...sources], url, lazy.length > 0);
  return problems;
}

for (const server of sites) {
  const { name, mode, root, origin } = server;
  requireOutput(server, mode, root);
  for (const file of globSync('**/*.html', { cwd: root }).sort()) {
    const path = `/${file.replace(/(^|\/)index\.html$/, '$1')}`;
    const url = new URL(path, origin).href;
    const status = path === '/404.html' ? 404 : 200;
    test.describe(`${name} ${mode} ${path}`, () => {
      for (const width of [320, 390, 768, 1440]) {
        test(`resources, reflow and keyboard access at ${width}px`, async ({ page }) => {
          const reduce = width === 320 || width === 768;
          await page.setViewportSize({ width, height: 850 });
          await page.emulateMedia({ reducedMotion: reduce ? 'reduce' : 'no-preference' });
          const problems = await visit(page, server, path, status);
          await page.evaluate(() => document.fonts.ready);
          for (const image of await page.locator('img').all()) {
            if ((await image.getAttribute('loading')) === 'lazy') await image.scrollIntoViewIfNeeded();
            await expect(image).toHaveJSProperty('complete', true);
            await image.evaluate((img: HTMLImageElement) => img.decode());
          }
          const html = page.locator('html');
          expect(await html.evaluate(el => el.scrollWidth), `${width}px`).toBeLessThanOrEqual(width);
          if (width === 320) {
            await html.evaluate(el => {
              el.style.fontSize = '200%';
            });
            await expect(html).toHaveCSS('font-size', '32px');
            expect(await html.evaluate(el => el.scrollWidth), '200% text').toBeLessThanOrEqual(width);
          }
          if (reduce) {
            const states = await page.evaluate(() =>
              document.getAnimations().map(animation => animation.playState),
            );
            expect(states).not.toContain('running');
          }
          await page.keyboard.press('Tab');
          const skip = page.locator('a[href="#content"]').first();
          await expect(skip).toBeFocused();
          await expect(skip).toBeVisible();
          await expect(skip).toBeInViewport({ ratio: 1 });
          await expect(skip).not.toHaveCSS('outline-style', 'none');
          await expect(skip).not.toHaveCSS('outline-width', '0px');
          await expect(skip).not.toHaveCSS('outline-color', 'rgba(0, 0, 0, 0)');
          await page.keyboard.press('Enter');
          await expect(page.getByRole('main')).toBeFocused();
          expect(problems).toEqual([]);
        });
      }

      test('automated accessibility', async ({ page }) => {
        await page.route(
          target => target.origin !== origin,
          route => route.abort(),
        );
        // Exercise the error handler at a nested URL, too.
        const target = status === 404 ? `${url}/missing/` : url;
        expect((await page.goto(target))?.status()).toBe(status);
        await page.evaluate(() => document.fonts.ready);
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      });
    });
  }
}

test('a policy block, a missing resource and an exception have distinct diagnostics', async ({
  page,
  baseURL,
}) => {
  const problems = await visit(page, serverFor('site', 'preview'), '/');
  expect(problems).toEqual([]);
  await page.evaluate(() => {
    new Image().src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>';
    new Image().src = '/missing-control.png';
    setTimeout(() => {
      throw new Error('uncaught control');
    }, 0);
  });
  await expect
    .poll(() => problems)
    .toEqual(
      expect.arrayContaining([
        'CSP img-src data',
        `HTTP 404 ${baseURL}/missing-control.png`,
        'exception: uncaught control',
      ]),
    );
});
