import { defineConfig } from '@playwright/test';
import { formEnv } from './tests/products.mjs';
import { exampleServers, servers, unconfigured } from './tests/servers';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: { baseURL: servers[0].origin, browserName: 'chromium' },
  webServer: [...servers, unconfigured, ...exampleServers].map(server => {
    const { mode, form, root, port, origin } = server;
    const production = mode === 'production' && port !== unconfigured.port;
    const example = 'scripts' in server ? server : undefined;
    return {
      command: 'caddy run --config deploy/Caddyfile',
      url: `${origin}/`,
      env: {
        BIND: '127.0.0.1',
        PORT: String(port),
        SITE_ROOT: root,
        PRODUCTION_HOST: production ? '127.0.0.1' : '',
        ...formEnv(form, mode),
        EXTRA_FORM_PATHS: example?.form ? '/de/anfrage/ /de/anfrage/index.html' : '',
        ...(example?.scripts.length
          ? { SCRIPT_PATHS: example.scripts.flatMap((path: string) => [path, `${path}index.html`]).join(' ') }
          : {}),
        REFERRER_POLICY: example?.form ? 'no-referrer' : 'strict-origin-when-cross-origin',
        EVENT_ACTION: production && example?.collector ? `${origin}/api/event` : '',
        EVENT_UPSTREAM: production && example?.collector ? `127.0.0.1:${example.collector}` : '',
        RECEIVER_UPSTREAM: production && example?.receiver ? `127.0.0.1:${example.receiver}` : '',
      },
    };
  }),
});
