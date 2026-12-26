import { expect, test } from '@playwright/test';
import { registerPages, visit } from './pages';
import { replacementServers, serverFor } from './servers';

for (const server of replacementServers) registerPages(server);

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
