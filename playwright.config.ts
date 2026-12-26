import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: { baseURL: 'http://127.0.0.1:4391' },
  webServer: ['preview', 'production'].map((mode, index) => ({
    command: 'caddy run --config deploy/Caddyfile',
    url: `http://127.0.0.1:${4391 + index}/`,
    env: {
      BIND: '127.0.0.1',
      PORT: String(4391 + index),
      SITE_ROOT: `.checks/${mode}`,
      PRODUCTION_HOST: mode === 'production' ? 'landing.example' : '',
    },
  })),
});
