import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createConnection } from 'node:net';
import { test } from 'node:test';
import { submitForm } from '../src/platform/forms/formcarry.ts';
import { startReceiver } from './receiver.ts';

const origin = 'http://127.0.0.1:4391';
const fields = { email: 'alex+test@example.invalid', message: 'A & B = 2 ☕' };
const body = 'email=alex%2Btest%40example.invalid&message=A+%26+B+%3D+2+%E2%98%95';

async function setup(t, mode) {
  const receiver = await startReceiver({ origin });
  t.after(() => receiver.close());
  receiver.mode = mode;
  return receiver;
}

test('an interrupted body is never counted and the receiver can serve the next request', async t => {
  const receiver = await setup(t, 'accepted');
  const { hostname, port, pathname } = new URL(receiver.action);
  const socket = createConnection(Number(port), hostname);
  try {
    socket.write(
      `POST ${pathname} HTTP/1.1\r\nHost: ${hostname}\r\nExpect: 100-continue\r\nContent-Length: 100\r\n\r\n`,
    );
    const [response] = await once(socket, 'data', { signal: AbortSignal.timeout(5000) });
    assert.match(response.toString(), /^HTTP\/1\.1 100 Continue/);
  } finally {
    socket.destroy();
  }
  assert.deepEqual(await submitForm(receiver.action, fields, AbortSignal.timeout(5000)), {
    status: 'accepted',
  });
  assert.equal(receiver.observed, 1);
  assert.equal(receiver.accepted, 1);
});

test('the delayed receiver sends headers before releasing the acknowledgement', async t => {
  const receiver = await setup(t, 'delayed');
  const response = await fetch(receiver.action, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body: new URLSearchParams(fields),
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(response.status, 200);
  assert.equal(receiver.accepted, 1);
  receiver.release();
  assert.equal((await response.json()).status, 'success');
});

for (const [mode, destination, accepted] of [
  ['accepted', '/thanks', 1],
  ['rejected', '/error', 0],
]) {
  test(`HTML POST navigates to ${destination}`, async t => {
    const receiver = await setup(t, mode);
    const response = await fetch(receiver.action, {
      method: 'POST',
      headers: { Accept: 'text/html', Origin: origin },
      body: new URLSearchParams(fields),
    });
    assert.ok(response.redirected);
    assert.equal(new URL(response.url).pathname, destination);
    assert.match(await response.text(), accepted ? /Submission accepted/ : /Go back/);
    assert.deepEqual(receiver.requests, [{ origin, referer: undefined, enhanced: false, body }]);
    assert.equal(receiver.accepted, accepted);
  });
}

for (const [mode, expected, accepted] of [
  ['accepted', { status: 'accepted' }, 1],
  ['rejected', { status: 'rejected', reason: 'fields', fields: ['email'] }, 0],
  ['limited', { status: 'rejected', reason: 'rate-limited' }, 0],
  ['html', { status: 'uncertain' }, 0],
  ['malformed', { status: 'uncertain' }, 0],
  ['incomplete', { status: 'uncertain' }, 0],
  ['conflict', { status: 'uncertain' }, 0],
  ['server', { status: 'uncertain' }, 0],
  ['redirect', { status: 'uncertain' }, 0],
  ['lost-before', { status: 'uncertain' }, 0],
  ['lost-after', { status: 'uncertain' }, 1],
]) {
  test(`enhanced POST handles ${mode} without a second attempt`, async t => {
    const receiver = await setup(t, mode);
    assert.deepEqual(await submitForm(receiver.action, fields, AbortSignal.timeout(5000)), expected);
    assert.equal(receiver.observed, 1);
    assert.equal(receiver.requests[0].enhanced, true);
    assert.equal(receiver.requests[0].body, body);
    assert.equal(receiver.accepted, accepted);
  });
}
