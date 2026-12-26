import { defineConfig } from '@playwright/test';
import { hostEnv } from './tests/products.ts';
import { replacementServers, type Server, serverFor, siteServers, unconfigured } from './tests/servers';

const productTests = ['**/product.spec.ts', '**/site.spec.ts'];

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: serverFor('site', 'preview').origin,
    browserName: 'chromium',
    trace: process.env.CI ? 'retain-on-failure' : 'off',
  },
  webServer: siteServers.map(webServer),
  projects: [
    { name: 'product', testMatch: productTests },
    {
      name: 'template',
      testIgnore: productTests,
      webServer: [...replacementServers, unconfigured].map(webServer),
    },
  ],
});

function webServer(server: Server) {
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
}
