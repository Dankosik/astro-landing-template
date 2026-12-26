import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { get } from 'node:http';
import { basename } from 'node:path';
import { buffer } from 'node:stream/consumers';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { load } from 'cheerio';
import { examples, expectations, formPaths, hostEnv, products } from './products.ts';

const container = process.env.DELIVERY_CONTAINER === '1';
const production = 'landing.example';
const local = '127.0.0.1';
const csp =
  "default-src 'none'; script-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
const localScripts = csp.replace("script-src 'none'", "script-src 'self'");

async function nativeServer(t, dir, host, env) {
  const port = 4491;
  const child = spawn('caddy', ['run', '--config', 'deploy/Caddyfile'], {
    env: {
      ...process.env,
      PORT: String(port),
      SITE_ROOT: `${dir}/dist`,
      BIND: local,
      PRODUCTION_HOST: host,
      ...env,
    },
  });
  let log = '';
  child.stderr.on('data', chunk => {
    log += chunk;
  });
  await once(child, 'spawn');
  t.after(async () => {
    assert.equal(child.exitCode, null, log);
    assert.equal(child.signalCode, null, log);
    child.kill();
    await once(child, 'close');
  });
  return { port };
}

function dockerServer(t, dir, source, host, env) {
  for (const file of ['deploy/Dockerfile', 'deploy/Caddyfile', '.dockerignore'])
    cpSync(file, `${dir}/${file}`);
  // Synthetic leaks must be absent even if accidentally copied into dist.
  mkdirSync(`${dir}/dist/.checks`);
  writeFileSync(`${dir}/dist/.checks/probe`, 'fixture');
  writeFileSync(`${dir}/dist/.env`, 'TOKEN=synthetic');
  const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim();
  const tag = `landing-check:${basename(dir)}`;
  docker('build', '-q', '-f', `${dir}/deploy/Dockerfile`, '-t', tag, dir);
  let id;
  t.after(() => {
    if (id) docker('rm', '-f', id);
    docker('image', 'rm', tag);
  });
  const settings = Object.entries({ PRODUCTION_HOST: host, ...env }).flatMap(([key, value]) => [
    '-e',
    `${key}=${value}`,
  ]);
  id = docker('run', '-d', '-p', `${local}::8080`, ...settings, tag);
  assert.equal(docker('exec', id, 'id', '-u'), '10001');
  docker('cp', `${id}:/srv/site`, `${dir}/served`);
  const files = root => readdirSync(root, { recursive: true }).sort();
  assert.deepEqual(files(`${dir}/served`), files(source));
  return {
    port: Number(docker('port', id, '8080/tcp').split(':').pop()),
    replace: file => docker('cp', `${dir}/dist/${file}`, `${id}:/srv/site/${file}`),
  };
}

async function request(port, host, path, etag) {
  const headers = { host };
  if (etag) headers['If-None-Match'] = etag;
  const req = get({ hostname: local, port, path, headers, signal: AbortSignal.timeout(5000) });
  const [res] = await once(req, 'response');
  return { status: res.statusCode, headers: res.headers, body: await buffer(res) };
}

for (const product of [...products, ...examples]) {
  const { name, root, form, dialogs = [], consent = [], collector, referrerPolicy } = product;
  const scripts = Object.keys(product.scripts ?? {});
  if (container && name !== 'site' && !form && !dialogs.length && !consent.length && !scripts.length)
    continue;
  for (const [mode, configured] of [
    ['preview', ''],
    ['preview', production],
    ['production', production],
  ]) {
    test(`${container ? 'Docker' : 'Caddy'} serves ${name} / ${mode}, public host: ${configured || 'none'}`, async t => {
      const source = `${root}/${mode}`;
      const dir = mkdtempSync('.checks/delivery-');
      t.after(() => rmSync(dir, { recursive: true, force: true }));
      cpSync(source, `${dir}/dist`, { recursive: true });
      const env = hostEnv(product, mode, `https://${production}`);
      const server = container
        ? dockerServer(t, dir, source, configured, env)
        : await nativeServer(t, dir, configured, env);
      for (let attempt = 0; ; attempt++) {
        try {
          await request(server.port, local, '/');
          break;
        } catch (error) {
          if (attempt >= 50 || !['ECONNREFUSED', 'ECONNRESET'].includes(error.code)) throw error;
          await sleep(100);
        }
      }

      const files = readdirSync(source, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile())
        .map(entry => `${entry.parentPath}/${entry.name}`.slice(source.length + 1));
      const routes = files.map(file => {
        const path = file
          .replace(/(^|\/)index\.html$/, '$1')
          .split('/')
          .map(encodeURIComponent)
          .join('/');
        return [`/${path}`, file];
      });
      assert.ok(files.includes('index.html') && files.includes('404.html'));
      for (const page of [...formPaths(product), ...dialogs, ...consent, ...scripts])
        assert.ok(
          routes.some(([path]) => path === page),
          page,
        );
      for (const host of [production, 'other.example']) {
        const check = async (path, status, cache) => {
          const { status: actual, headers, body } = await request(server.port, host, path);
          const label = `${host}${path}`;
          assert.equal(actual, status, label);
          assert.equal(headers['cache-control'], cache, label);
          const page = path.replace(/\/index\.html$/, '/');
          const { action, dialog, controls } = expectations(product, mode, page);
          const live = mode === 'production' && host === configured;
          const enabled = status === 200 && action && (live || !configured);
          const independent = status === 200 && (dialog || (controls && !action) || scripts.includes(page));
          const event = live && collector ? `https://${production}/api/event` : undefined;
          let policy = independent ? localScripts : csp;
          if (enabled) {
            // Caddy permits connect-src and script-src even for an unenhanced POST.
            policy = localScripts.replace(
              "form-action 'none'",
              `form-action ${action}; connect-src ${action}`,
            );
          }
          if (event && (enabled || independent)) policy += enabled ? ` ${event}` : `; connect-src ${event}`;
          assert.equal(headers['content-security-policy'], policy, label);
          assert.equal(headers['permissions-policy'], 'camera=(), microphone=(), geolocation=()', label);
          assert.equal(
            headers['referrer-policy'],
            referrerPolicy ?? 'strict-origin-when-cross-origin',
            label,
          );
          assert.equal(headers['x-content-type-options'], 'nosniff', label);
          const protectedHost = host !== configured || status === 404;
          assert.equal(headers['x-robots-tag'], protectedHost ? 'noindex, nofollow' : undefined, label);
          return { headers, body };
        };
        for (const [path, file] of routes) {
          if (file === '404.html') continue;
          const cache = path.startsWith('/_astro/') ? 'public, max-age=31536000, immutable' : 'no-cache';
          const { body } = await check(path, 200, cache);
          assert.ok(body.equals(readFileSync(`${source}/${file}`)), path);
          if (path.endsWith('/')) {
            const index = await check(`${path}index.html`, 200, cache);
            assert.ok(index.body.equals(body), path);
          }
          // Even a preview served under the configured production host retains its HTML directive.
          if (mode === 'preview' && file.endsWith('.html')) {
            assert.match(load(body)('meta[name=robots]').attr('content'), /noindex/, path);
          }
          if (path !== '/' && path.endsWith('/')) {
            const query = '?lang=en&share=feed%2B1';
            const { headers } = await check(path.slice(0, -1) + query, 308, 'no-cache');
            assert.equal(headers.location, path + query);
          }
        }
        for (const path of [
          '/404',
          '/404/',
          '/404.html',
          '/404.html/',
          `/${basename(dir)}/`,
          `/_astro/${basename(dir)}.js`,
        ]) {
          const { body } = await check(path, 404, 'no-store');
          assert.ok(body.equals(readFileSync(`${source}/404.html`)), path);
        }
      }

      for (const [path, file] of [
        ['/', 'index.html'],
        ['/robots.txt', 'robots.txt'],
      ]) {
        const {
          headers: { etag },
          body,
        } = await request(server.port, production, path);
        assert.ok(etag, path);
        assert.equal((await request(server.port, production, path, etag)).status, 304, path);
        const changed = Buffer.concat([body, Buffer.from('\n')]);
        writeFileSync(`${dir}/dist/${file}`, changed);
        server.replace?.(file);
        const fresh = await request(server.port, production, path, etag);
        assert.equal(fresh.status, 200, path);
        assert.ok(fresh.body.equals(changed), path);
        assert.notEqual(fresh.headers.etag, etag, path);
      }
    });
  }
}
