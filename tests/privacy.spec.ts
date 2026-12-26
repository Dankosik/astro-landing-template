import { test as base, expect, type Page } from '@playwright/test';
import { startCollector } from './collector.ts';
import { modulePath } from './modules.ts';
import { startReceiver } from './receiver.ts';
import { productServer } from './servers';

const spring = { utm_source: 'newsletter', utm_medium: 'email', utm_campaign: 'spring' };
const query = `?${new URLSearchParams(spring)}`;
const fields = { email: 'reader@example.invalid', message: 'A & B — synthetic enquiry' };
const eventSource = 'src/platform/measurement/plausible-event.ts';
const adapter = modulePath(productServer('analytics', 'production').root, eventSource);
const previewAdapter = modulePath(productServer('analytics', 'preview').root, eventSource);
type Receiver = Awaited<ReturnType<typeof startReceiver>>;
type Collector = Awaited<ReturnType<typeof startCollector>>;

function managed(product: string, mode: string) {
  const { origin, form } = productServer(product, mode);
  if (!form) throw new Error(`Missing managed form for ${product}`);
  return { origin, form };
}

const test = base.extend<{
  product: 'campaign' | 'local' | 'analytics';
  live: Receiver;
  collector: Collector;
  tracking: string[];
}>({
  product: 'campaign',
  live: async ({ product }, use) => {
    const { origin, form } = managed(product, 'production');
    const receiver = await startReceiver({
      origin,
      port: Number(new URL(form.production).port),
      allowCampaign: product !== 'analytics',
    });
    try {
      await use(receiver);
    } finally {
      await receiver.close();
    }
  },
  collector: async ({ tracking }, use) => {
    const { collector: port } = productServer('analytics', 'production');
    if (!port) throw new Error('Missing local collector');
    const collector = await startCollector(port);
    try {
      await use(collector);
      expect(tracking.filter(path => path === '/api/event')).toHaveLength(collector.requests.length);
    } finally {
      await collector.close();
    }
  },
  tracking: [
    async ({ page, product }, use) => {
      const { origin, form } = managed(product, 'production');
      const allowed = [
        origin,
        origin.replace('127.0.0.1', 'localhost'),
        productServer(product, 'preview').origin,
        new URL(form.production).origin,
        new URL(form.preview).origin,
      ];
      const unexpected: string[] = [];
      const tracking: string[] = [];
      await page.route(
        url => !allowed.includes(url.origin),
        route => {
          unexpected.push(route.request().url());
          return route.abort();
        },
      );
      page.on('request', request => {
        const url = new URL(request.url());
        if ([adapter, previewAdapter, '/api/event'].includes(url.pathname)) tracking.push(url.pathname);
      });
      await use(tracking);
      expect(unexpected).toEqual([]);
    },
    { auto: true },
  ],
});

test.use({
  viewport: { width: 390, height: 850 },
  baseURL: async ({ product }, use) => use(productServer(product, 'production').origin),
});

async function enquire(page: Page) {
  const link = page.locator('[data-cta="enquiry"]');
  await expect(link).toHaveAttribute('href', '/contact/');
  await link.press('Enter');
  await expect(page).toHaveURL(/\/contact\/$/);
}

async function submit(page: Page, outcome = 'accepted') {
  await page.getByLabel('Email').fill(fields.email);
  await page.getByLabel('Message').fill(fields.message);
  await page.getByRole('button', { name: 'Send enquiry' }).focus();
  await page.keyboard.press('Enter');
  if (outcome === 'blocked') return;
  if (outcome === 'native') await expect(page.getByRole('heading')).toHaveText('Submission accepted');
  else await expect(page.locator('#contact [role="status"]')).toHaveAttribute('data-state', outcome);
}

function checkBody(receiver: Receiver, expected = fields, count = 1) {
  expect(receiver.observed).toBe(count);
  const request = receiver.requests[count - 1];
  if (!request) throw new Error('Expected a form submission');
  expect(request.referer).toBeUndefined();
  const body = new URLSearchParams(request.body);
  expect(body.size).toBe(Object.keys(expected).length);
  expect(Object.fromEntries(body)).toEqual(expected);
}

function campaign(page: Page) {
  return page.evaluate((): unknown => JSON.parse(sessionStorage.getItem('campaign') ?? 'null'));
}

test('first touch survives navigation, a second campaign and reload without analytics', async ({
  page,
  live,
  tracking,
}) => {
  await page.goto(`/${query}&gclid=discard&other=ignored`);
  expect(await campaign(page)).toBeNull();
  await page.locator('#marketing').press('Space');
  expect(await campaign(page)).toHaveProperty('fields', spring);
  await expect(page.locator('a[href*="?"]')).toHaveCount(0);
  await enquire(page);
  await page.goto(`/contact/${query.replace('spring', 'summer')}`);
  await page.reload();
  await expect(page.locator('#marketing')).toBeChecked();
  await expect(page.locator('#analytics')).not.toBeChecked();
  await submit(page);
  checkBody(live, { ...fields, ...spring });
  expect(tracking).toEqual([]);
});

test('a newly saved campaign expires without another navigation or submission', async ({ page }) => {
  await page.goto(`/${query}`);
  await page.clock.install();
  await page.locator('#marketing').check();
  await page.clock.fastForward('29:00');
  expect(await campaign(page)).toHaveProperty('fields', spring);
  await page.clock.fastForward('01:01');
  expect(await campaign(page)).toBeNull();
});

test('expiry clears first touch in an open tab and Back cannot restore it', async ({ page, live }) => {
  await page.goto(`/${query}`);
  await page.locator('#marketing').check();
  // Playwright's clock replaces Performance, including the entry used to recognize a fresh navigation.
  await page.clock.install();
  await enquire(page);
  await page.clock.fastForward('29:00');
  await submit(page);
  checkBody(live, { ...fields, ...spring });
  await page.clock.fastForward('01:01');
  expect(await campaign(page)).toBeNull();
  await page.goBack();
  expect(await campaign(page)).toBeNull();
  await enquire(page);
  await submit(page);
  checkBody(live, fields, 2);
});

test('a fresh grant after withdrawal does not recover the old campaign on Back', async ({ page, live }) => {
  await page.goto(`/${query}`);
  await page.locator('#marketing').check();
  await enquire(page);
  expect(await campaign(page)).toHaveProperty('fields', spring);
  await page.locator('#marketing').uncheck();
  expect(await campaign(page)).toBeNull();
  await submit(page);
  checkBody(live);
  await page.locator('#marketing').check();
  await page.goBack();
  await expect(page.locator('#marketing')).toBeChecked();
  expect(await campaign(page)).toBeNull();
});

test('withdrawal clears the campaign even when the attribution module fails to load', async ({
  page,
  live,
}) => {
  await page.goto(`/${query}`);
  await page.locator('#marketing').check();
  expect(await campaign(page)).toHaveProperty('fields', spring);

  // Block the code that reads the campaign query, even if the bundler moves it into a shared chunk.
  const { root } = productServer('campaign', 'production');
  const capture = modulePath(root, 'src/platform/attribution/campaign.ts');
  let blocked = false;
  await page.route(
    `**${capture}`,
    route => {
      blocked = true;
      return route.abort();
    },
    { times: 1 },
  );
  await page.goto('/notes/');
  expect(blocked).toBe(true);
  await expect(page.locator('#marketing')).toBeChecked();
  await page.locator('#refuse-all').press('Enter');
  await expect(page.locator('#marketing')).not.toBeChecked();
  expect(await campaign(page)).toBeNull();

  await page.locator('#marketing').check();
  await page.goto('/contact/');
  await expect(page.locator('#marketing')).toBeChecked();
  await submit(page);
  checkBody(live);
});

test('analytics alone does not save a denied visit for a subsequent marketing grant', async ({
  page,
  live,
  tracking,
}) => {
  await page.goto(`/${query}`);
  await page.locator('#analytics').check();
  expect(await campaign(page)).toBeNull();
  await enquire(page);
  await page.locator('#marketing').check();
  await submit(page);
  checkBody(live);
  expect(tracking).toEqual([]);
});

test('ambiguous, malformed, unapproved and excessive inputs never reach storage or the receiver', async ({
  page,
  live,
}) => {
  await page.goto('/');
  await page.locator('#marketing').check();
  const inputs = [
    `${query}&utm_source=newsletter`,
    query.replace('spring', '%E0%A4%A'),
    query.replace('spring', 'visitor-input'),
    `${query}&extra=${'x'.repeat(2048)}`,
  ];
  for (const [index, input] of inputs.entries()) {
    await page.goto(`/contact/${input}`);
    expect(await campaign(page)).toBeNull();
    await submit(page);
    checkBody(live, fields, index + 1);
  }
});

test('a malformed stored campaign is dropped without losing the enquiry', async ({ page, live }) => {
  await page.goto(`/contact/${query}`);
  await page.locator('#marketing').check();
  expect(await campaign(page)).toHaveProperty('fields', spring);
  await page.evaluate(values => {
    sessionStorage.setItem(
      'campaign',
      JSON.stringify({
        fields: { ...values, utm_campaign: ['spring'] },
        expires: Date.now() + 60_000,
      }),
    );
  }, spring);
  await submit(page);
  checkBody(live);
  expect(await campaign(page)).toBeNull();
});

test('changing the configured action before submit strips attribution', async ({ page, live }) => {
  await page.goto(`/contact/${query}`);
  await page.locator('#marketing').check();
  expect(await campaign(page)).toHaveProperty('fields', spring);
  const action = `${live.action}?other`;
  await page.locator('#contact').evaluate((form, url) => form.setAttribute('action', url), action);
  const request = page.waitForRequest(action);
  await submit(page, 'uncertain');
  expect((await request).postData()).toBe(new URLSearchParams(fields).toString());
});

test.describe('page-local attribution', () => {
  test.use({ product: 'local' });
  test('a 30-day deadline survives the browser timer limit without extending on use', async ({
    page,
    live,
  }) => {
    const day = 86_400_000;
    await page.goto(`/contact/${query}`);
    await page.clock.install();
    await page.locator('#marketing').check();
    await page.clock.fastForward(24 * day);
    await page.clock.fastForward(5 * day);
    await submit(page);
    checkBody(live, { ...fields, ...spring });
    await page.clock.fastForward(day + 1000);
    await submit(page);
    checkBody(live, fields, 2);
  });

  test('only an approved query on the form page can contribute fields', async ({ page, live }) => {
    await page.goto(`/${query}`);
    await page.locator('#marketing').check();
    expect(await campaign(page)).toBeNull();
    await enquire(page);
    await submit(page);
    checkBody(live);
    await page.goto(`/contact/${query}`);
    await submit(page);
    checkBody(live, { ...fields, ...spring }, 2);
    expect(await campaign(page)).toBeNull();
  });
});

for (const product of ['campaign', 'analytics'] as const) {
  test.describe(product, () => {
    test.use({ product });
    test('preview and alternate host cannot activate tracking or reach the protected form', async ({
      page,
      live,
      collector,
      tracking,
    }) => {
      const { origin, form } = managed(product, 'preview');
      const preview = await startReceiver({ origin, port: Number(new URL(form.preview).port) });
      try {
        await page.goto(`${origin}/${query}`);
        await page.locator('#accept-all').click();
        await enquire(page);
        await submit(page);
        checkBody(preview);
        expect(await campaign(page)).toBeNull();
      } finally {
        await preview.close();
      }
      const wrongHost = productServer(product, 'production').origin.replace('127.0.0.1', 'localhost');
      await page.goto(`${wrongHost}/${query}`);
      await page.locator('#accept-all').click();
      await enquire(page);
      expect(await campaign(page)).toBeNull();
      const violation = page.waitForEvent('console', message => message.text().includes('form-action'));
      await submit(page, 'blocked');
      expect((await violation).text()).toContain(live.action);
      expect(live.observed).toBe(0);
      expect(tracking).toEqual([]);
      expect(collector.requests).toEqual([]);
    });

    test('blocked session storage keeps the base form usable', async ({
      page,
      live,
      tracking,
      collector,
    }) => {
      await page.addInitScript(() =>
        Object.defineProperty(window, 'sessionStorage', {
          get() {
            throw new DOMException('Storage blocked', 'SecurityError');
          },
        }),
      );
      await page.goto(`/${query}`);
      await page.locator('#accept-all').click();
      await enquire(page);
      await submit(page);
      checkBody(live);
      expect(tracking).toEqual([]);
      expect(collector.requests).toEqual([]);
    });

    for (const scripts of ['disabled', 'blocked']) {
      test.describe(scripts, () => {
        test.use({ javaScriptEnabled: scripts !== 'disabled' });
        test('native navigation and submission carry only the base fields', async ({
          page,
          live,
          tracking,
          collector,
        }) => {
          if (scripts === 'blocked') await page.route('**/*.js', route => route.abort());
          await page.goto(`/${query}`);
          await enquire(page);
          await expect(page.locator('#consent')).not.toBeVisible();
          await submit(page, 'native');
          checkBody(live);
          expect(live.requests[0]?.enhanced).toBe(false);
          expect(tracking).toEqual([]);
          expect(collector.requests).toEqual([]);
        });
      });
    }
  });
}

async function grantAnalytics(page: Page) {
  const activated = page.waitForEvent(
    'requestfinished',
    request => new URL(request.url()).pathname === adapter,
  );
  await page.getByRole('checkbox', { name: /Analytics/ }).press('Space');
  await activated;
}

test.describe('measurement without attribution', () => {
  test.use({ product: 'analytics' });

  test('refusal survives reload, malformed preferences and marketing alone never load analytics', async ({
    page,
    tracking,
    collector,
    live,
  }) => {
    await page.goto(`/${query}`);
    await expect(page.getByRole('group', { name: 'Privacy choices' })).toBeVisible();
    await expect(
      page.locator(
        'link[rel=preconnect],link[rel=dns-prefetch],link[href*=plausible],script[src*=plausible]',
      ),
    ).toHaveCount(0);
    expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])).toEqual([
      0,
      0,
      '',
    ]);
    await page.getByRole('button', { name: 'Refuse all' }).press('Enter');
    await page.reload();
    expect(
      await page.evaluate((): unknown => JSON.parse(sessionStorage.getItem('consent') ?? 'null')),
    ).toEqual({
      analytics: false,
      marketing: false,
    });
    await page.evaluate(() => sessionStorage.setItem('consent', '{"analytics":true,"marketing":"yes"}'));
    await page.reload();
    await expect(page.locator('#analytics')).not.toBeChecked();
    await page.locator('#marketing').check();
    await enquire(page);
    await submit(page);
    checkBody(live);
    expect(await campaign(page)).toBeNull();
    expect(tracking).toEqual([]);
    expect(collector.requests).toEqual([]);
  });

  test('the collector sees only a new click and a new confirmed lead with approved identifiers', async ({
    page,
    live,
    collector,
  }) => {
    await page.goto(`/${query}`);
    await enquire(page);
    await submit(page);
    checkBody(live);
    await grantAnalytics(page);
    expect(collector.requests).toEqual([]);
    await page.locator('#analytics').uncheck();
    await page.goto(`/${query}`);
    await page.context().addCookies([{ name: 'sample', value: 'private', url: page.url() }]);
    await grantAnalytics(page);
    await enquire(page);
    await expect.poll(() => collector.requests.length).toBe(1);
    await submit(page);
    checkBody(live, fields, 2);
    await expect.poll(() => collector.requests.length).toBe(2);
    await page.locator('#analytics').uncheck();
    await page.goto('/');
    await enquire(page);
    await submit(page);
    checkBody(live, fields, 3);
    const domain = 'consultancy.example';
    expect(
      collector.requests.map(({ method, url, headers, body }): unknown => {
        expect(method).toBe('POST');
        expect(url).toBe('/api/event');
        expect(headers['content-type']).toBe('application/json');
        expect(headers['user-agent']).toContain('Chrome');
        expect(headers['x-forwarded-for']).toBe('127.0.0.1');
        expect(headers.referer).toBeUndefined();
        expect(headers.cookie).toBeUndefined();
        expect(headers.origin).toBeUndefined();
        return JSON.parse(body);
      }),
    ).toEqual([
      {
        name: 'CTA Click',
        domain,
        url: 'https://consultancy.example/home',
        props: { page: 'home', locale: 'en', cta: 'enquiry' },
      },
      {
        name: 'Lead Accepted',
        domain,
        url: 'https://consultancy.example/contact',
        props: { page: 'contact', locale: 'en' },
      },
    ]);
  });

  test('a blocked analytics module leaves the enquiry link and form usable', async ({
    page,
    live,
    tracking,
    collector,
  }) => {
    const errors: Error[] = [];
    page.on('pageerror', error => errors.push(error));
    await page.route(adapter, route => route.abort());
    await page.goto('/');
    const blocked = page.waitForEvent(
      'requestfailed',
      request => new URL(request.url()).pathname === adapter,
    );
    await page.locator('#analytics').check();
    await blocked;
    await enquire(page);
    await submit(page);
    checkBody(live);
    expect(tracking).toEqual([adapter, adapter]);
    expect(collector.requests).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('withdrawal cancels activation while the adapter is still loading', async ({
    page,
    live,
    collector,
  }) => {
    const pending = Promise.withResolvers<void>();
    await page.route(adapter, async route => {
      await pending.promise;
      await route.continue();
    });
    await page.goto('/contact/');
    const requested = page.waitForRequest(adapter);
    await page.locator('#analytics').check();
    await requested;
    const loaded = page.waitForEvent(
      'requestfinished',
      request => new URL(request.url()).pathname === adapter,
    );
    await page.locator('#analytics').uncheck();
    pending.resolve();
    await loaded;
    await submit(page);
    checkBody(live);
    await page.reload();
    await submit(page);
    checkBody(live, fields, 2);
    expect(collector.requests).toEqual([]);
  });

  for (const mode of ['redirect', 'rejected', 'malformed', 'lost-after'] as const) {
    test(`${mode} never counts as a lead`, async ({ page, live, collector, tracking }) => {
      live.mode = mode;
      await page.goto('/contact/');
      await grantAnalytics(page);
      await submit(page, mode === 'rejected' ? 'rejected' : 'uncertain');
      checkBody(live);
      expect(tracking).not.toContain('/api/event');
      expect(collector.requests).toEqual([]);
    });
  }

  test('collector failure leaves the acknowledgement intact without retry', async ({
    page,
    live,
    collector,
  }) => {
    collector.status = 503;
    await page.goto('/contact/');
    await grantAnalytics(page);
    const response = page.waitForResponse('**/api/event');
    await submit(page);
    expect((await response).status()).toBe(503);
    await expect(page.getByLabel('Email')).toHaveValue('');
    checkBody(live);
    expect(collector.requests).toHaveLength(1);
  });
});
