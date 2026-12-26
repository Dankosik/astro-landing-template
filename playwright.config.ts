import { defineConfig } from '@playwright/test';
import { hostEnv } from './tests/products.ts';
import { exampleServers, serverFor, servers, unconfigured } from './tests/servers';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: serverFor('site', 'preview').origin,
    browserName: 'chromium',
    trace: process.env.CI ? 'retain-on-failure' : 'off',
  },
  webServer: [...servers, unconfigured, ...exampleServers].map(server => {
    const { mode, root, port, origin } = server;
    const production = mode === 'production' && port !== unconfigured.port;
    return {
      command: 'caddy run --config deploy/Caddyfile',
      url: `${origin}/`,
      env: {
        BIND: '127.0.0.1',
        PORT: String(port),
        SITE_ROOT: root,
        PRODUCTION_HOST: production ? '127.0.0.1' : '',
        ...hostEnv(server, mode, origin),
      },
    };
  }),
});
