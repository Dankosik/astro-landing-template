import { defineConfig } from '@playwright/test';
import { formEnv } from './tests/products.ts';
import { serverFor, servers, unconfigured } from './tests/servers';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: serverFor('site', 'preview').origin,
    browserName: 'chromium',
    trace: process.env.CI ? 'retain-on-failure' : 'off',
  },
  webServer: [...servers, unconfigured].map(({ mode, form, root, port, origin }) => ({
    command: 'caddy run --config deploy/Caddyfile',
    url: `${origin}/`,
    env: {
      BIND: '127.0.0.1',
      PORT: String(port),
      SITE_ROOT: root,
      PRODUCTION_HOST: mode === 'production' && port !== unconfigured.port ? '127.0.0.1' : '',
      ...formEnv(form, mode),
    },
  })),
});
