import { expect, test } from '@playwright/test';
import { servers } from './servers';

for (const { mode, origin } of servers.filter(server => server.name === 'media')) {
  for (const width of [390, 1440]) {
    test(`media ${mode} chooses photos for a ${width}px viewport`, async ({ page }) => {
      await page.setViewportSize({ width, height: 850 });
      const fonts: string[] = [];
      page.on('request', request => {
        if (request.resourceType() === 'font') fonts.push(request.url());
      });
      await page.goto(origin);
      await page.evaluate(() => document.fonts.ready);
      expect(fonts).toEqual([expect.stringContaining('/dm-sans-latin-wght-normal.')]);
      expect(await page.evaluate(() => document.fonts.check('1rem "DM Sans Variable"'))).toBe(true);

      const full = page.getByRole('img', { name: /Earth rising/ });
      const detail = page.getByRole('img', { name: /shadows inside the craters/ });
      await expect(full).toBeInViewport();
      await expect(full).toHaveAttribute('fetchpriority', 'high');
      await expect(full).toHaveAttribute('loading', 'eager');
      await expect(detail).not.toBeInViewport();
      await expect(detail).toHaveAttribute('loading', 'lazy');
      await detail.scrollIntoViewIfNeeded();
      await expect(detail).toHaveJSProperty('complete', true);

      for (const photo of [full, detail]) {
        const { slot, selected, candidates, ratio } = await photo.evaluate(async (img: HTMLImageElement) => {
          await img.decode();
          const selected = img.currentSrc;
          // These local Astro URLs are simple paths with width descriptors.
          const candidates = await Promise.all(
            img.srcset.split(',').map(async entry => {
              const [path, descriptor] = entry.trim().split(/\s+/);
              if (!path || !descriptor) throw new Error(`Invalid image candidate: ${entry}`);
              const resource = new Image();
              resource.src = path;
              await resource.decode();
              return {
                url: resource.src,
                descriptor,
                width: resource.naturalWidth,
                height: resource.naturalHeight,
              };
            }),
          );
          return {
            slot: Math.ceil(img.getBoundingClientRect().width * devicePixelRatio),
            selected,
            candidates,
            ratio: Number(img.getAttribute('width')) / Number(img.getAttribute('height')),
          };
        });
        for (const candidate of candidates) {
          expect(candidate.descriptor, candidate.url).toBe(`${candidate.width}w`);
          expect(candidate.width / candidate.height, candidate.url).toBe(ratio);
        }
        const chosen = candidates.find(item => item.url === selected);
        expect(chosen?.width).toBe(width === 390 ? 384 : 768);
        expect(chosen?.width).toBeGreaterThanOrEqual(slot);
      }
    });
  }

  test(`media ${mode} shows copy while the font is pending and after a failure`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 850 });
    const release = Promise.withResolvers<void>();
    await page.route('**/*.woff2', async route => {
      await release.promise;
      await route.abort();
    });
    const intro = page.getByText('Look past Earth');
    try {
      await page.goto(origin, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => document.fonts.status === 'loading');
      expect(
        await page.evaluate(() => [...document.fonts].find(face => face.status === 'loading')?.display),
      ).toBe('swap');
      await expect(intro).toBeVisible();
      await expect(intro).toBeInViewport({ ratio: 1 });
    } finally {
      release.resolve();
    }
    const statuses = await page.evaluate(async () =>
      [...(await document.fonts.ready)].map(face => face.status),
    );
    expect(statuses).toContain('error');
    await expect(intro).toBeVisible();
    await expect(intro).toBeInViewport({ ratio: 1 });
    await page.getByRole('link', { name: 'Study the craters' }).click();
    await expect(page.getByRole('heading', { name: 'The lunar horizon' })).toBeInViewport();
  });
}
