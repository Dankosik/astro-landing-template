import { test as base, expect, type Locator, type Page } from '@playwright/test';
import { fixtureForm } from './products.ts';
import { startReceiver } from './receiver.ts';
import { serverFor, unconfigured } from './servers';

const production = serverFor('forms', 'production').origin;
const preview = serverFor('forms', 'preview').origin;
const email = 'reader+test@example.org';
const message = 'Repair a 20 × 30 cm book & cover?';

type Receiver = Awaited<ReturnType<typeof startReceiver>>;

// One file runs sequentially. Start fresh counters on the two baked-in loopback ports.
const test = base.extend<{ live: Receiver; sandbox: Receiver }>({
  live: async ({ page }, use) => {
    const receiver = await startReceiver({
      origin: production,
      port: Number(new URL(fixtureForm.production).port),
    });
    try {
      const external: string[] = [];
      await page.route(
        url => !['127.0.0.1', 'localhost'].includes(url.hostname),
        route => {
          external.push(route.request().url());
          return route.abort();
        },
      );
      await use(receiver);
      expect(external).toEqual([]);
    } finally {
      await receiver.close();
    }
  },
  sandbox: async ({ live }, use) => {
    const receiver = await startReceiver({
      origin: preview,
      port: Number(new URL(fixtureForm.preview).port),
    });
    try {
      expect(receiver.action).not.toBe(live.action);
      await use(receiver);
    } finally {
      await receiver.close();
    }
  },
});

test.use({ viewport: { width: 390, height: 850 } });

async function fill(page: Page, origin = production) {
  await page.goto(origin + fixtureForm.path);
  await page.locator('#email').fill(email);
  await page.locator('#message').fill(message);
  return page.getByRole('button', { name: 'Send request' });
}

function checkPost(receiver: Receiver, origin: string, enhanced: boolean, accepted: number) {
  const [request] = receiver.requests;
  if (!request) throw new Error('Expected a form submission');
  expect(receiver.observed).toBe(1);
  expect(receiver.accepted).toBe(accepted);
  expect(request).toMatchObject({ origin, enhanced });
  expect([...new URLSearchParams(request.body)]).toEqual([
    ['email', email],
    ['message', message],
  ]);
}

const outcomes = [
  { mode: 'accepted', feedback: 'accepted', heading: 'Submission accepted', accepted: 1 },
  { mode: 'rejected', feedback: 'rejected', heading: 'Check your email address', accepted: 0 },
  { mode: 'html', feedback: 'can’t confirm', heading: 'Maintenance', accepted: 0 },
  { mode: 'lost-after', feedback: 'can’t confirm', heading: null, accepted: 1 },
] as const;
type Scenario = (typeof outcomes)[number];

async function checkEnhanced(page: Page, button: Locator, { mode, feedback }: Scenario) {
  await button.press('Enter');
  await expect(page.getByRole('status')).toContainText(feedback);
  const success = mode === 'accepted';
  await expect(page.locator('#email')).toHaveValue(success ? '' : email);
  await expect(page.locator('#message')).toHaveValue(success ? '' : message);
  await expect(button).toBeEnabled();
  await expect(page.locator('#message')).toBeEditable();
  if (mode === 'rejected') {
    await expect(page.locator('#email')).toBeFocused();
    await expect(page.locator('#email')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#email')).toHaveAccessibleDescription(/Check the email/);
    await page.locator('#email').fill('other@example.org');
    await expect(page.locator('#email')).not.toHaveAttribute('aria-invalid', 'true');
  }
}

async function checkNative(page: Page, button: Locator, { mode, heading }: Scenario) {
  if (heading === null) {
    const failed = page.waitForEvent('requestfailed', r => r.method() === 'POST');
    await button.press('Enter');
    expect((await failed).isNavigationRequest()).toBe(true);
    return;
  }
  await button.press('Enter');
  await expect(page.getByRole('heading', { name: heading })).toBeVisible();
  if (mode === 'rejected') await expect(page.locator('body')).toContainText('Go back');
  await page.goBack();
  await expect(page).toHaveURL(production + fixtureForm.path);
  await expect(button).toBeEnabled();
}

for (const scripts of ['off', 'blocked', 'on']) {
  test.describe(`scripts ${scripts}`, () => {
    test.use({ javaScriptEnabled: scripts !== 'off' });
    const enhanced = scripts === 'on';
    let blocked = 0;
    test.beforeEach(async ({ page }) => {
      blocked = 0;
      if (scripts === 'blocked') {
        await page.route('**/*.js', route => {
          blocked++;
          return route.abort();
        });
      }
    });

    for (const scenario of outcomes) {
      test(`production ${scenario.mode}`, async ({ page, live, sandbox }) => {
        live.mode = scenario.mode;
        const button = await fill(page);
        if (scripts === 'blocked') expect(blocked).toBe(1);
        await expect(page.getByRole('status')).toHaveText('');
        if (enhanced) await checkEnhanced(page, button, scenario);
        else await checkNative(page, button, scenario);
        checkPost(live, production, enhanced, scenario.accepted);
        expect(sandbox.observed).toBe(0);
      });
    }

    test('preview reaches only the isolated destination', async ({ page, live, sandbox }) => {
      const button = await fill(page, preview);
      await button.click();
      await expect(page.getByRole(enhanced ? 'status' : 'heading')).toContainText('accepted');
      checkPost(sandbox, preview, enhanced, 1);
      expect(live.observed).toBe(0);
    });

    test('a disabled fieldset omits its values from the POST', async ({ page, live }) => {
      const button = await fill(page);
      await page.locator('#message').evaluate(input => {
        const group = document.createElement('fieldset');
        group.disabled = true;
        input.replaceWith(group);
        group.append(input);
      });
      const reply = page.waitForResponse(live.action);
      await button.press('Enter');
      // The fixture receiver requires both fields and records the body even on refusal.
      expect((await reply).status()).toBe(400);
      expect(live.requests).toMatchObject([{ enhanced, body: new URLSearchParams({ email }).toString() }]);
      if (enhanced) {
        await expect(page.getByRole('status')).toContainText('can’t confirm');
        await page.locator('fieldset').evaluate(group => group.removeAttribute('disabled'));
        await button.click();
        await expect(page.getByRole('status')).toContainText('accepted');
        expect(new URLSearchParams(live.requests[1]?.body).get('message')).toBe(message);
      }
    });

    for (const [label, origin] of [
      ['alternate host', production.replace('127.0.0.1', 'localhost')],
      ['missing host', unconfigured.origin],
      ['misrouted preview', preview],
    ] as const) {
      test(`${label} blocks the protected recipient`, async ({ page, live, sandbox }) => {
        const button = await fill(page, origin);
        // Deliberately break the preview HTML without changing the host's policy.
        if (origin === preview)
          await page
            .locator('form')
            .evaluate((form, url) => form.setAttribute('action', url), fixtureForm.production);
        const directive = origin === preview && enhanced ? 'connect-src' : 'form-action';
        const violation = page.waitForEvent('console', {
          predicate: msg => msg.text().includes(directive),
          timeout: 4000,
        });
        await button.focus();
        await page.keyboard.press('Enter');
        expect((await violation).text()).toContain(fixtureForm.production);
        expect(page.url()).toBe(origin + fixtureForm.path);
        expect(live.observed).toBe(0);
        expect(sandbox.observed).toBe(0);
      });
    }
  });
}

test('a stale field name reports the mismatch and preserves the native POST', async ({ page, live }) => {
  // Change only the submitted name before the deferred enhancement runs.
  await page.addInitScript(() => {
    document.addEventListener('readystatechange', () => {
      if (document.readyState === 'interactive')
        document.querySelector('#message')?.setAttribute('name', 'project');
    });
  });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const button = await fill(page);
  expect(errors).toEqual(['Expected field name "message", found "project"']);
  const response = page.waitForResponse(fixtureForm.production);
  await button.press('Enter');
  expect((await response).status()).toBe(400);
  expect(live.requests).toHaveLength(1);
  expect(live.requests[0]?.enhanced).toBe(false);
  expect([...new URLSearchParams(live.requests[0]?.body)]).toEqual([
    ['email', email],
    ['project', message],
  ]);
});

test('duplicate names leave earlier fields under native control', async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('readystatechange', () => {
      if (document.readyState !== 'interactive') return;
      const duplicate = document.createElement('input');
      duplicate.name = 'message';
      document.querySelector('form')?.append(duplicate);
    });
  });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(production + fixtureForm.path);
  const feedback = page.locator('#email-error');
  await feedback.evaluate(element => {
    element.textContent = 'Product feedback';
  });
  await page.locator('#email').fill(email);
  expect(await feedback.textContent()).toBe('Product feedback');
  expect(errors).toEqual(['Expected one input or textarea for field "message"']);
});

for (const [id, diagnostic] of [
  ['', 'Missing id for field "message"'],
  ['brief', 'Missing error element #brief-error for field "message"'],
] as const) {
  test(`markup diagnostic: ${diagnostic}`, async ({ page }) => {
    await page.addInitScript(value => {
      document.addEventListener('readystatechange', () => {
        if (document.readyState === 'interactive')
          document.querySelector('#message')?.setAttribute('id', value);
      });
    }, id);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(production + fixtureForm.path);
    expect(errors).toEqual([diagnostic]);
  });
}

test.describe('native constraints', () => {
  test.use({ javaScriptEnabled: false });
  test('invalid input stays local after keyboard navigation from the plain page', async ({ page, live }) => {
    const requests: string[] = [];
    page.on('request', req => requests.push(req.resourceType()));
    await page.goto(production);
    expect(requests).not.toContain('script');
    await page.getByRole('link', { name: 'Request a quote' }).press('Enter');
    await expect(page).toHaveURL(production + fixtureForm.path);
    await page.getByRole('button').press('Enter');
    await expect(page.locator('#email')).toBeFocused();
    expect(live.observed).toBe(0);
  });
});

for (const mode of [
  'server',
  'malformed',
  'lost-before',
  'redirect',
  'offline',
  'delayed',
  'limited',
  'no-cors',
] as const) {
  test(`enhanced ${mode} preserves input`, async ({ page, live, context }) => {
    const button = await fill(page);
    if (mode === 'offline') await context.setOffline(true);
    else live.mode = mode;
    await button.click();
    const status = page.getByRole('status');
    await expect(status).toContainText(mode === 'limited' ? '15 seconds' : 'can’t confirm', {
      timeout: 14000,
    });
    await expect(page.locator('#email')).toHaveValue(email);
    await expect(page.locator('#message')).toHaveValue(message);
    await expect(button).toBeEnabled();
    await expect(page.locator('#email')).toBeEditable();
    if (mode === 'offline') expect(live.observed).toBe(0);
    else checkPost(live, production, true, Number(mode === 'delayed' || mode === 'no-cors'));
  });
}

for (const mode of ['accepted', 'malformed', 'rejected'] as const) {
  test(`Enter from a field reveals ${mode} feedback and preserves product locks`, async ({ page, live }) => {
    await page.setViewportSize({ width: 320, height: 480 });
    live.mode = mode;
    await fill(page);
    const locked = page.locator('#message');
    await locked.evaluate(input => input.setAttribute('readonly', ''));
    const field = page.locator('#email');
    await field.press('Enter');
    const status = page.getByRole('status');
    await expect(status).toHaveAttribute('data-state', mode === 'malformed' ? 'uncertain' : mode);
    await expect(field).toBeEditable();
    await expect(locked).toHaveJSProperty('readOnly', true);
    if (mode === 'rejected') {
      await expect(field).toBeFocused();
      await expect(field).toBeInViewport();
    } else {
      await expect(status).toBeInViewport({ ratio: 1 });
    }
    checkPost(live, production, true, Number(mode === 'accepted'));
  });
}

test('a late reply leaves a visitor who moved outside the form in place', async ({ page, live }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  live.mode = 'delayed';
  await fill(page);
  await page.locator('#email').press('Enter');
  const status = page.getByRole('status');
  await expect(status).toContainText('Sending');
  const main = page.getByRole('main');
  await main.focus();
  await page.evaluate(() => window.scrollTo(0, 0));
  live.release();
  await expect(status).toContainText('accepted');
  await expect(main).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('pending clicks and Enter share one request without dropping focus', async ({ page, live }) => {
  live.mode = 'delayed';
  const button = await fill(page);
  await button.click();
  const status = page.getByRole('status');
  await expect(status).toContainText('Sending');
  await expect(button).toBeFocused();
  await button.click({ force: true });
  await page.locator('#email').press('Enter');
  await expect.poll(() => live.observed).toBe(1);
  live.release();
  await expect(status).toContainText('accepted');
  await expect(button).toBeEnabled();
  checkPost(live, production, true, 1);
});
