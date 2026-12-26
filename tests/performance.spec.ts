import { expect, type Page, type Request, test } from '@playwright/test';
import { expectations } from './products.ts';
import { servers } from './servers';

declare global {
  interface Window {
    loadSample: {
      lcp?: { tag: string | undefined; url: string; ms: number };
      shifts: number[];
    };
  }
}

// Tracing changes the load timings we sample here.
test.use({ trace: 'off' });

async function coldLoad(page: Page, origin: string) {
  await page.route(
    url => url.origin !== origin,
    route => route.abort(),
  );
  await page.addInitScript(() => {
    const sample: Window['loadSample'] = { shifts: [] };
    window.loadSample = sample;
    new PerformanceObserver(list => {
      for (const entry of list.getEntries() as LargestContentfulPaint[]) {
        sample.lcp = { tag: entry.element?.localName, url: entry.url, ms: Math.round(entry.startTime) };
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & { hadRecentInput: boolean; value: number };
        if (!shift.hadRecentInput) sample.shifts.push(shift.value);
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  expect((await page.goto(origin))?.status()).toBe(200);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => window.loadSample.lcp);
}

for (const server of servers.filter(server => server.mode === 'production')) {
  const { name, mode, origin } = server;
  for (const width of [390, 1440]) {
    test(`cold load ${name} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 850 });
      const requests: Request[] = [];
      page.on('requestfinished', request => requests.push(request));
      await coldLoad(page, origin);
      // biome-ignore lint/suspicious/noPlaywrightWaitForTimeout: Fixed observation window after load, font readiness and the first paint candidate.
      await page.waitForTimeout(500);
      const paint = await page.evaluate(() => window.loadSample);
      const bytes: Record<string, number> = { document: 0, stylesheet: 0, script: 0, font: 0, image: 0 };
      for (const request of requests) {
        const type = request.resourceType();
        bytes[type] = (bytes[type] ?? 0) + (await request.sizes()).responseBodySize;
      }
      expect(bytes.document).toBeGreaterThan(0);
      if (expectations(server, mode, '/').entries.length) expect(bytes.script).toBeGreaterThan(0);
      else expect(bytes.script).toBe(0);
      console.log(JSON.stringify({ name, width, ...paint, bytes }));
    });
  }
}

test('a late insertion produces a layout shift', async ({ page, baseURL }) => {
  await coldLoad(page, new URL('/', baseURL).origin);
  const before = await page.evaluate(() => {
    const count = window.loadSample.shifts.length;
    const spacer = document.createElement('div');
    spacer.style.minHeight = '50vh';
    document.body.prepend(spacer);
    return count;
  });
  await page.waitForFunction(count => window.loadSample.shifts.length > count, before);
  expect(await page.evaluate(() => window.loadSample.shifts.at(-1))).toBeGreaterThan(0);
});
