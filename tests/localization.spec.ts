import AxeBuilder from '@axe-core/playwright';
import { test as base, expect } from '@playwright/test';
import { startReceiver } from './receiver.mjs';
import { productServer } from './servers';

const { origin, form } = productServer('consultancy', 'production');
if (!form) throw new Error('Missing consultancy receiver');
const port = Number(new URL(form.production).port);
const test = base.extend<{ receiver: Awaited<ReturnType<typeof startReceiver>> }>({
  receiver: async ({ page }, use) => {
    const receiver = await startReceiver({ origin, port });
    try {
      await page.route(
        url => url.hostname !== '127.0.0.1',
        route => route.abort(),
      );
      await use(receiver);
    } finally {
      await receiver.close();
    }
  },
});
test.use({ viewport: { width: 390, height: 850 } });

const locales = [
  {
    language: 'en-GB',
    name: 'English',
    home: '/',
    path: '/contact/',
    cta: 'Plan a workshop',
    skip: 'Skip to content',
    email: 'Email',
    message: 'Message',
    submit: 'Send enquiry',
    pending: 'Sending your enquiry',
    rejected: 'was rejected',
    error: /Check the email address/,
    accepted: 'was accepted',
    uncertain: 'can’t confirm receipt',
    wait: '15 seconds',
  },
  {
    language: 'de-DE',
    name: 'Deutsch',
    home: '/de/',
    path: '/de/anfrage/',
    cta: 'Workshop planen',
    skip: 'Zum Inhalt',
    email: 'E-Mail-Adresse',
    message: 'Nachricht',
    submit: 'Anfrage senden',
    pending: 'wird gesendet',
    rejected: 'wurde abgelehnt',
    error: /Prüfen Sie die E-Mail-Adresse/,
    accepted: 'wurde angenommen',
    uncertain: 'nicht bestätigen',
    wait: '15 Sekunden',
  },
];

for (const locale of locales) {
  const other = locales.find(candidate => candidate !== locale);
  if (!other) throw new Error('Missing test language');

  test.describe(`native ${locale.name}`, () => {
    test.use({ javaScriptEnabled: false, locale: other.language });
    test('keyboard language links round-trip between equivalent pages and submit normally', async ({
      page,
      receiver,
    }) => {
      const responses: string[] = [];
      page.on('response', response => {
        if (response.request().isNavigationRequest())
          responses.push(`${response.status()} ${response.url()}`);
      });
      await page.goto(origin + locale.home);
      await page.getByRole('link', { name: locale.cta }).press('Enter');
      await expect(page).toHaveURL(origin + locale.path);
      await page.getByRole('link', { name: other.name }).press('Enter');
      await expect(page).toHaveURL(origin + other.path);
      await page.getByRole('link', { name: locale.name }).press('Enter');
      await expect(page).toHaveURL(origin + locale.path);
      expect(responses).toEqual(
        [locale.home, locale.path, other.path, locale.path].map(path => `200 ${origin}${path}`),
      );
      await expect(page.locator('html')).toHaveAttribute('lang', locale.language);
      await page.keyboard.press('Tab');
      await expect(page.getByRole('link', { name: locale.skip })).toBeFocused();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Tab');
      await expect(page.getByLabel(locale.email)).toBeFocused();
      await page.keyboard.type('visitor@example.org');
      await page.keyboard.press('Tab');
      await page.keyboard.type('Six people');
      await page.keyboard.press('Tab');
      await expect(page.getByRole('button', { name: locale.submit })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('heading')).toHaveText('Submission accepted');
      expect(receiver.accepted).toBe(1);
      expect(receiver.requests).toMatchObject([
        { enhanced: false, body: 'email=visitor%40example.org&message=Six+people' },
      ]);
    });
  });

  test(`${locale.name} keeps corrections, pending, acceptance and uncertainty in the page language`, async ({
    page,
    receiver,
  }) => {
    await page.goto(origin + locale.path);
    const email = page.getByLabel(locale.email);
    const message = page.getByLabel(locale.message);
    const submit = page.getByRole('button', { name: locale.submit });
    const status = page.getByRole('status');
    await email.fill('visitor@example.org');
    await message.fill('Überprüfung');
    receiver.mode = 'rejected';
    await submit.click();
    await expect(status).toContainText(locale.rejected);
    await expect(email).toBeFocused();
    await expect(email).toHaveAccessibleDescription(locale.error);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await email.fill('other@example.org');
    await expect(email).not.toHaveAttribute('aria-invalid', 'true');
    receiver.mode = 'limited';
    await submit.click();
    await expect(status).toContainText(locale.wait);
    receiver.mode = 'delayed';
    await submit.click();
    await expect(status).toContainText(locale.pending);
    receiver.release();
    await expect(status).toContainText(locale.accepted);
    await expect(email).toHaveValue('');
    expect(receiver.accepted).toBe(1);
    receiver.mode = 'lost-after';
    await email.fill('third@example.org');
    await message.fill('Zweite Anfrage');
    await submit.click();
    await expect(status).toContainText(locale.uncertain);
    await expect(message).toHaveValue('Zweite Anfrage');
    expect(receiver.accepted).toBeGreaterThan(1);
  });
}
