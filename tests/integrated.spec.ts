import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test as base, expect, type Page } from '@playwright/test';
import { startCollector } from './collector.ts';
import { modulePath } from './modules.ts';
import { startReceiver } from './receiver.ts';
import { exampleServers, productServer } from './servers';

const live = productServer('integrated', 'production');
const adapterPath = modulePath(live.root, 'src/platform/measurement/plausible-event.ts');
const preview = productServer('integrated', 'preview');
const campaign = { utm_source: 'newsletter', utm_medium: 'email', utm_campaign: 'spring' };
const entry = `/?${new URLSearchParams(campaign)}`;
const enquiry = { email: 'demo@example.invalid', message: 'A & B — synthetic workshop' };
const test = base.extend<{
  db: DatabaseSync;
  collector: Awaited<ReturnType<typeof startCollector>>;
}>({
  db: async ({ request }, use) => {
    const dir = mkdtempSync(join(tmpdir(), 'workshop-'));
    const file = join(dir, 'records.sqlite');
    const child = spawn(process.execPath, ['receiver/server.mjs'], {
      env: { ...process.env, RECEIVER_DB: file, RECEIVER_PORT: String(live.receiver) },
    });
    const closed = once(child, 'close');
    let db: DatabaseSync | undefined;
    try {
      await Promise.race([
        once(child.stdout, 'data'),
        closed.then(() => {
          throw new Error('Receiver stopped before listening');
        }),
      ]);
      expect((await request.get(`http://127.0.0.1:${live.receiver}/readyz`)).status()).toBe(204);
      db = new DatabaseSync(file);
      await use(db);
    } finally {
      db?.close();
      child.kill();
      await closed;
      rmSync(dir, { recursive: true, force: true });
    }
  },
  collector: async ({ page }, use) => {
    if (!live.collector) throw new Error('Missing collector');
    const collector = await startCollector(live.collector);
    try {
      await page.route(
        url => !['127.0.0.1', 'localhost'].includes(url.hostname),
        route => route.abort(),
      );
      await use(collector);
    } finally {
      await collector.close();
    }
  },
});
test.use({ baseURL: live.origin, viewport: { width: 390, height: 850 } });

function records(db: DatabaseSync) {
  return db
    .prepare('SELECT payload FROM enquiries ORDER BY rowid')
    .all()
    .map((row): unknown => JSON.parse(String(row.payload)));
}

async function submit(page: Page, message = enquiry.message) {
  await page.locator('#email').fill(enquiry.email);
  await page.locator('#message').fill(message);
  await page.locator('#contact button').focus();
  await page.keyboard.press('Enter');
}

test('German validation, new acceptance and replay of a counted enquiry', async ({ page, db, collector }) => {
  await page.goto(entry);
  await page.locator('[data-dialog]').press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-dialog]')).toBeFocused();
  await page.locator('#marketing').check();
  await page.locator('[data-cta]').click();
  await page.locator('nav a[lang="de-DE"]').click();
  await expect(page).toHaveURL(`${live.origin}/de/anfrage/`);
  await expect(page.locator('#marketing')).toBeChecked();
  const adapter = page.waitForResponse(adapterPath);
  await page.locator('#analytics').check();
  await (await adapter).finished();
  const status = page.locator('#contact [role=status]');
  await submit(page, '   ');
  await expect(status).toContainText('abgelehnt');
  await expect(page.locator('#message')).toBeFocused();
  expect(records(db)).toEqual([]);
  expect(collector.requests).toEqual([]);

  const accepted = page.waitForResponse('**/enquiries');
  await submit(page);
  const response = await accepted;
  expect(response.headers()['cache-control']).toContain('no-store');
  const first: unknown = await response.json();
  if (!first || typeof first !== 'object' || !('reference' in first) || typeof first.reference !== 'string') {
    throw new Error('Missing enquiry reference');
  }
  expect(first).toHaveProperty('replayed', false);
  await expect(status).toContainText('angenommen');
  await expect(status).toContainText(first.reference);
  expect(records(db)).toEqual([{ ...enquiry, ...campaign }]);
  await expect.poll(() => collector.requests.length).toBe(1);
  expect(collector.requests.map((r): unknown => JSON.parse(r.body))).toEqual([
    {
      name: 'Lead Accepted',
      domain: 'consultancy.example',
      url: 'https://consultancy.example/contact',
      props: { page: 'contact', locale: 'de' },
    },
  ]);

  // Force a transport replay of the already counted key through the real proxy.
  const key = await response.request().headerValue('idempotency-key');
  if (!key) throw new Error('Enhanced request missing its key');
  await page.route(
    '**/enquiries',
    route =>
      route.continue({
        headers: { ...route.request().headers(), 'idempotency-key': key },
      }),
    { times: 1 },
  );
  const replay = page.waitForResponse('**/enquiries');
  await submit(page);
  expect(await (await replay).json()).toEqual({ ...first, replayed: true });
  await expect(status).toContainText(first.reference);
  expect(records(db)).toHaveLength(1);
  expect(collector.requests).toHaveLength(1);
});

for (const state of ['unchanged', 'withdrawn', 'expired']) {
  test(`retry after a lost reply when attribution is ${state}`, async ({ page, db, collector }) => {
    await page.goto(entry);
    await page.locator('#accept-all').click();
    if (state === 'expired') await page.clock.install();
    const adapter = page.waitForResponse(adapterPath);
    await page.goto('/de/anfrage/');
    await (await adapter).finished();
    if (state === 'expired') await page.clock.fastForward('29:00');

    await page.route(
      '**/enquiries',
      async route => {
        // Playwright reissues this POST outside Chromium. Preserve its Fetch Metadata.
        const committed = await route.fetch({
          headers: { ...route.request().headers(), 'sec-fetch-site': 'same-origin' },
        });
        expect(committed.status()).toBe(200);
        expect(await committed.json()).toHaveProperty('replayed', false);
        await route.abort();
      },
      { times: 1 },
    );
    await submit(page);
    const status = page.locator('#contact [role=status]');
    await expect(status).toContainText('nicht bestätigen');
    await expect(page.locator('#message')).toHaveValue(enquiry.message);
    expect(records(db)).toEqual([{ ...enquiry, ...campaign }]);
    const original = db.prepare('SELECT reference, intent FROM enquiries').get();

    if (state === 'withdrawn') await page.locator('#marketing').uncheck();
    if (state === 'expired') await page.clock.fastForward('01:01');
    const recovered = page.waitForResponse('**/enquiries');
    await page.locator('#contact button').click();
    const response = await recovered;
    expect(Object.fromEntries(new URLSearchParams(response.request().postData() ?? ''))).toEqual(
      state === 'unchanged' ? { ...enquiry, ...campaign } : enquiry,
    );
    expect(await response.request().headerValue('idempotency-key')).toBe(original?.intent);
    expect(await response.json()).toEqual({
      status: 'accepted',
      reference: original?.reference,
      replayed: true,
    });
    await expect(status).toContainText('angenommen');
    expect(records(db)).toEqual([{ ...enquiry, ...campaign }]);
    expect(collector.requests).toHaveLength(0);
  });
}

test('a failed intent key leaves the enquiry editable until the visitor retries', async ({ page, db }) => {
  const errors: Error[] = [];
  page.on('pageerror', error => errors.push(error));
  await page.goto('/contact/');
  await page.evaluate(() => {
    const generate = crypto.randomUUID.bind(crypto);
    crypto.randomUUID = () => {
      crypto.randomUUID = generate;
      throw new Error('Key generation unavailable');
    };
  });
  await submit(page);
  const status = page.locator('#contact [role=status]');
  await expect(status).toContainText('can’t confirm');
  await expect(page.locator('#email')).toHaveValue(enquiry.email);
  await expect(page.locator('#message')).toHaveValue(enquiry.message);
  await expect(page.locator('#email')).toBeEditable();
  await expect(page.locator('#message')).toBeEditable();
  const button = page.locator('#contact button');
  await expect(button).toBeEnabled();
  expect(records(db)).toEqual([]);
  await button.press('Enter');
  await expect(status).toContainText('accepted');
  expect(records(db)).toEqual([enquiry]);
  expect(errors).toEqual([]);
});

test('withdrawing marketing, then analytics, preserves the base action', async ({ page, db, collector }) => {
  await page.goto(entry);
  await page.locator('#accept-all').click();
  const adapter = page.waitForResponse(adapterPath);
  await page.goto('/de/anfrage/');
  await (await adapter).finished();
  expect(await page.evaluate(() => sessionStorage.getItem('campaign'))).toBeTruthy();
  await page.locator('#marketing').uncheck();
  expect(await page.evaluate(() => sessionStorage.getItem('campaign'))).toBeNull();
  await submit(page);
  await expect.poll(() => collector.requests.length).toBe(1);
  expect(records(db)).toEqual([enquiry]);
  await page.locator('#analytics').uncheck();
  await page.reload();
  await submit(page);
  await expect(page.getByRole('status')).toContainText('angenommen');
  expect(records(db)).toEqual([enquiry, enquiry]);
  expect(collector.requests).toHaveLength(1);
});

test('proxy rejects oversize input, keeps the database private and never acknowledges a failed write', async ({
  page,
  db,
  request,
}) => {
  const headers = { 'Sec-Fetch-Site': 'same-origin' };
  const large = await request.post('/enquiries', {
    headers,
    form: { ...enquiry, message: 'x'.repeat(33000) },
  });
  expect(large.status()).toBe(413);
  expect(await large.text()).not.toContain(enquiry.email);
  expect((await request.get('/readyz')).status()).toBe(404);
  await page.goto('/contact/');
  db.exec('BEGIN IMMEDIATE');
  try {
    await submit(page);
    await expect(page.getByRole('status')).toContainText('can’t confirm');
    await expect(page.locator('#message')).toHaveValue(enquiry.message);
    expect(records(db)).toEqual([]);
  } finally {
    db.exec('ROLLBACK');
  }
});

for (const scripts of ['on', 'off', 'blocked']) {
  test.describe(`integrated scripts ${scripts}`, () => {
    test.use({ javaScriptEnabled: scripts !== 'off' });
    test.beforeEach(async ({ page }) => {
      if (scripts === 'blocked') await page.route('**/*.js', route => route.abort());
    });

    test('preview and wrong host never reach protected recipients', async ({
      page,
      db,
      collector,
      request,
    }) => {
      const wrong = live.origin.replace('127.0.0.1', 'localhost');
      if (!preview.form) throw new Error('Missing preview recipient');
      const sandbox = await startReceiver({
        origin: preview.origin,
        port: Number(new URL(preview.form.preview).port),
      });
      try {
        await page.goto(preview.origin + entry);
        if (scripts === 'on') await page.locator('#accept-all').click();
        await page.locator('[data-cta]').click();
        await submit(page);
        if (scripts === 'on') await expect(page.getByRole('status')).toContainText('accepted');
        else await expect(page.getByRole('heading')).toHaveText('Submission accepted');
        expect(sandbox.observed).toBe(1);
        expect(Object.fromEntries(new URLSearchParams(sandbox.requests[0]?.body))).toEqual(enquiry);

        await page.goto(wrong + entry);
        if (scripts === 'on') await page.locator('#accept-all').click();
        const response = await page.goto(`${wrong}/de/anfrage/`);
        expect(response?.headers()['content-security-policy']).toContain("form-action 'none'");
        const violation = page.waitForEvent('console', message => message.text().includes('form-action'));
        await submit(page);
        await violation;
        for (const host of [wrong, preview.origin]) {
          for (const path of ['/enquiries', '/api/event']) {
            const denied = await request.post(host + path, {
              form: enquiry,
              headers: { 'Sec-Fetch-Site': 'same-origin' },
            });
            expect(denied.ok()).toBe(false);
          }
        }
        expect(records(db)).toEqual([]);
        expect(collector.requests).toEqual([]);
      } finally {
        await sandbox.close();
      }
    });

    if (scripts !== 'on') {
      test('native details, language links and durable submission work without tracking', async ({
        page,
        db,
        collector,
      }) => {
        await page.goto(entry);
        await page.locator('[data-dialog]').press('Enter');
        await expect(page.locator('#planning')).toBeVisible();
        await page.locator('[data-cta]').press('Enter');
        await page.locator('nav a[lang="de-DE"]').press('Enter');
        await submit(page, '   ');
        await expect(page.getByRole('heading')).toHaveText('Anfrage prüfen');
        await page.goBack();
        await submit(page);
        await expect(page.getByRole('heading')).toHaveText('Anfrage gespeichert');
        expect(records(db)).toEqual([enquiry]);
        expect(collector.requests).toEqual([]);
      });
    }
  });
}

test('only configured documents can connect to their chosen recipients', async ({ request }) => {
  for (const server of exampleServers) {
    for (const path of ['/', '/contact/', '/de/anfrage/index.html', '/notes/']) {
      if (!server.form && path !== '/' && path !== '/notes/') continue;
      const response = await request.get(server.origin + path);
      const policy = response.headers()['content-security-policy'] ?? '';
      const action = ['/contact/', '/de/anfrage/index.html'].includes(path)
        ? server.form?.[server.mode]
        : undefined;
      const permitted = [];
      if (action) permitted.push(action);
      if (server.collector && server.mode === 'production') permitted.push(`${server.origin}/api/event`);
      const connect = policy.split('; ').find(directive => directive.startsWith('connect-src '));
      expect(connect?.split(' ').slice(1) ?? [], response.url()).toEqual(permitted);
      expect(policy).toContain(`form-action ${action ?? "'none'"}`);
    }
  }
});
