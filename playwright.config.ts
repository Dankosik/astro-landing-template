import { defineConfig } from '@playwright/test';
import { formEnv } from './tests/products.mjs';
import { servers, unconfigured } from './tests/servers';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: { baseURL: servers[0].origin, browserName: 'chromium' },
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
