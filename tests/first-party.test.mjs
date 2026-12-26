import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { text } from 'node:stream/consumers';
import test from 'node:test';

const payload = { email: 'seed@example.org', message: 'private sample <b>text</b>' };
const campaign = { utm_source: 'newsletter', utm_medium: 'email', utm_campaign: 'spring' };
const headers = { Accept: 'application/json', 'Idempotency-Key': randomUUID() };
const body = new URLSearchParams(payload);

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'enquiries-'));
  const file = join(dir, 'records.sqlite');
  const env = { ...process.env, RECEIVER_DB: file, RECEIVER_PORT: '0' };
  let diagnostics = '';
  let service;
  let closed;
  let origin;
  let db;

  async function start() {
    service = spawn(process.execPath, ['receiver/server.ts'], { env });
    closed = once(service, 'close');
    service.stderr.on('data', chunk => {
      diagnostics += chunk;
    });
    const [line] = await Promise.race([
      once(service.stdout, 'data'),
      closed.then(() => {
        throw new Error('Receiver stopped before listening');
      }),
    ]);
    diagnostics += line;
    origin = `http://${String(line).trim().split(' ').at(-1)}`;
    assert.equal((await fetch(`${origin}/readyz`)).status, 204);
    db ??= new DatabaseSync(file);
  }
  async function stop(signal = 'SIGTERM') {
    service.kill(signal);
    const [code, reason] = await closed;
    if (signal === 'SIGKILL') assert.equal(reason, signal);
    else assert.equal(code, 0);
  }
  function operator(...args) {
    return JSON.parse(
      execFileSync(process.execPath, ['receiver/operator.ts', ...args], { env, encoding: 'utf8' }),
    );
  }
  t.after(async () => {
    if (service?.exitCode === null && !service.signalCode) await stop();
    db?.close();
    rmSync(dir, { recursive: true, force: true });
    for (const secret of [...Object.values(payload), headers['Idempotency-Key']]) {
      assert.ok(!diagnostics.includes(secret));
    }
  });
  return {
    start,
    stop,
    operator,
    get url() {
      return `${origin}/enquiries`;
    },
    get db() {
      return db;
    },
    get permissions() {
      return statSync(file).mode & 0o777;
    },
    post(fields = payload, requestHeaders = headers) {
      return fetch(this.url, { method: 'POST', headers: requestHeaders, body: new URLSearchParams(fields) });
    },
  };
}

test('native pages show correction, confirmation and uncertainty without reflecting private input', async t => {
  const f = fixture(t);
  await f.start();
  assert.equal(f.permissions, 0o600);
  const native = { ...payload, lang: 'de' };
  const invalid = await f.post({ ...native, message: '  ' }, {});
  assert.equal(invalid.status, 422);
  assert.match(await invalid.text(), /Anfrage prüfen/);
  f.db.exec('BEGIN IMMEDIATE');
  assert.equal((await fetch(new URL('/readyz', f.url))).status, 503);
  const blocked = await f.post(native, {});
  assert.equal(blocked.status, 503);
  assert.match(await blocked.text(), /Speicherung unklar/);
  f.db.exec('ROLLBACK');
  assert.deepEqual(f.operator('list'), []);

  const accepted = await f.post(native, {});
  assert.equal(accepted.status, 200);
  assert.equal(accepted.headers.get('cache-control'), 'no-store');
  const html = await accepted.text();
  assert.match(html, /lang="de"/);
  assert.match(html, /Anfrage gespeichert/);
  for (const value of Object.values(payload)) assert.ok(!html.includes(value));
  const [record] = f.operator('list');
  assert.ok(html.includes(record.reference));
  assert.deepEqual(record.payload, payload);
  assert.equal((await f.post(native, {})).status, 200);
  assert.equal(f.operator('list').length, 2);
});

test('malformed, unapproved, oversized and cross-origin sends leave no records', async t => {
  const f = fixture(t);
  await f.start();
  for (const fields of [
    { ...payload, extra: 'unexpected' },
    { ...payload, utm_campaign: 'unapproved' },
    { ...payload, message: 'x'.repeat(2001) },
    { ...payload, lang: 'fr' },
    [...body, ['email', 'repeated@example.org']],
  ]) {
    const response = await f.post(fields);
    assert.equal(response.status, 422);
    assert.equal((await response.json()).status, 'rejected');
  }
  assert.deepEqual(await (await f.post({ email: 'invalid', message: ' ' })).json(), {
    status: 'rejected',
    fields: ['email', 'message'],
  });
  assert.equal((await f.post(payload, { Accept: 'application/json' })).status, 400);
  assert.equal((await f.post(payload, { ...headers, 'Idempotency-Key': 'invalid' })).status, 400);
  assert.equal((await f.post(payload, { ...headers, 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  assert.equal((await f.post(payload, { ...headers, 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await f.post({ ...payload, message: 'x'.repeat(33000) })).status, 413);
  const stream = request(f.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  stream.write('message=');
  stream.end('x'.repeat(33000));
  const [response] = await once(stream, 'response');
  assert.equal(response.statusCode, 413);
  response.resume();
  assert.equal((await fetch(f.url)).status, 404);
  assert.deepEqual(f.operator('list'), []);
});

test('concurrent retries converge, conflicts reveal nothing and expiry allows a fresh record', async t => {
  const f = fixture(t);
  await f.start();
  const attributed = { ...payload, ...campaign };
  const responses = await Promise.all(Array.from({ length: 8 }, () => f.post(attributed)));
  const results = await Promise.all(responses.map(res => res.json()));
  const { reference } = results[0];
  assert.equal(results.filter(result => !result.replayed).length, 1);
  for (const result of results) {
    assert.equal(result.reference, reference);
    assert.equal(result.status, 'accepted');
  }
  assert.deepEqual(
    f.operator('list').map(row => row.payload),
    [attributed],
  );
  for (const retry of [
    { ...campaign, ...payload, lang: 'de' },
    payload,
    { ...attributed, utm_campaign: 'summer' },
  ]) {
    const res = await f.post(retry);
    assert.deepEqual(await res.json(), { status: 'accepted', reference, replayed: true });
  }
  assert.deepEqual(
    f.operator('list').map(row => row.payload),
    [attributed],
  );
  for (const changed of [
    { ...payload, email: 'different@example.org' },
    { ...attributed, message: 'changed' },
  ]) {
    const res = await f.post(changed);
    assert.equal(res.status, 409);
    assert.deepEqual(await res.json(), { status: 'rejected', fields: [] });
  }
  f.db.prepare('UPDATE enquiries SET acceptedAt = ?').run(Date.now() - 31 * 86400000);
  const next = await (await f.post(attributed)).json();
  assert.equal(next.replayed, false);
  assert.notEqual(next.reference, reference);
  assert.equal(f.operator('list').length, 2);
  assert.deepEqual(f.operator('purge'), { deleted: 1 });
  assert.deepEqual(f.operator('list', reference), []);
  assert.equal(f.operator('list')[0].reference, next.reference);
});

test('a malformed stored enquiry cannot confirm a replay or replace the original', async t => {
  const f = fixture(t);
  await f.start();
  const accepted = await (await f.post()).json();
  const update = f.db.prepare('UPDATE enquiries SET payload = ?');
  for (const damaged of [JSON.stringify({ ...payload, utm_source: 42 }), 'invalid JSON']) {
    update.run(damaged);
    const retry = await f.post();
    assert.equal(retry.status, 503);
    assert.deepEqual(await retry.json(), { status: 'uncertain' });
  }
  update.run(JSON.stringify(payload));
  assert.deepEqual(await (await f.post()).json(), { ...accepted, replayed: true });
  assert.equal(f.operator('list').length, 1);
});

test('failure after insert rolls back, a lost reply after commit survives abrupt restart', async t => {
  const f = fixture(t);
  await f.start();
  // FAIL leaves the write pending. It is the receiver's job to roll the transaction back.
  f.db.exec("CREATE TRIGGER interrupt AFTER INSERT ON enquiries BEGIN SELECT RAISE(FAIL, 'stop'); END");
  const failed = await f.post();
  assert.equal(failed.status, 503);
  assert.deepEqual(await failed.json(), { status: 'uncertain' });
  f.db.exec('DROP TRIGGER interrupt');
  await f.stop('SIGKILL');
  await f.start();
  assert.deepEqual(f.operator('list'), []);

  const proxy = createServer();
  proxy.listen(0, '127.0.0.1');
  await once(proxy, 'listening');
  t.after(() => proxy.close());
  const incoming = once(proxy, 'request');
  const client = fetch(`http://127.0.0.1:${proxy.address().port}/enquiries`, {
    method: 'POST',
    headers,
    body,
  });
  const [req, res] = await Promise.race([incoming, client]);
  let accepted;
  try {
    const upstream = await fetch(f.url, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': req.headers['content-type'] },
      body: await text(req),
    });
    assert.equal(upstream.status, 200);
    accepted = await upstream.json();
    assert.equal(accepted.status, 'accepted');
    assert.equal(accepted.replayed, false);
  } finally {
    res.destroy();
    await assert.rejects(client);
  }
  await f.stop('SIGKILL');
  await f.start();
  const records = f.operator('list');
  assert.equal(records.length, 1);
  const [{ reference }] = records;
  assert.equal(reference, accepted.reference);
  assert.deepEqual(records[0].payload, payload);
  const replay = await f.post({ ...payload, ...campaign });
  assert.equal(replay.status, 200);
  assert.deepEqual(await replay.json(), { status: 'accepted', reference, replayed: true });
  assert.deepEqual(f.operator('list', reference), records);
  assert.equal(f.operator('list').length, 1);
});

test('a stalled upload is closed without storing a partial record', { timeout: 10000 }, async t => {
  const f = fixture(t);
  await f.start();
  const req = request(f.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  const result = await new Promise(resolve => {
    req.once('response', res => {
      res.resume();
      resolve(res.statusCode);
    });
    req.once('error', error => resolve(error.code));
    req.write('message=unfinished');
  });
  assert.ok(result === 408 || result === 'ECONNRESET');
  assert.deepEqual(f.operator('list'), []);
});

test('graceful shutdown drains an in-flight POST and an interrupted upload cannot be accepted', async t => {
  const f = fixture(t);
  await f.start();
  function upload() {
    const req = request(f.url, {
      method: 'POST',
      headers: { Expect: '100-continue', 'Content-Type': 'application/x-www-form-urlencoded' },
    });
    req.flushHeaders();
    return req;
  }
  const partial = upload();
  partial.on('error', () => {});
  await once(partial, 'continue');
  partial.write('email=unfinished');
  await f.stop('SIGKILL');
  await f.start();
  assert.deepEqual(f.operator('list'), []);
  const complete = upload();
  await once(complete, 'continue');
  const stopping = f.stop();
  complete.end(body.toString());
  const [response] = await once(complete, 'response');
  assert.equal(response.statusCode, 200);
  assert.match(await text(response), /Enquiry saved/);
  await stopping;
  assert.deepEqual(
    f.operator('list').map(row => row.payload),
    [payload],
  );
});
