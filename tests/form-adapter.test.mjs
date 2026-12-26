import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { text } from 'node:stream/consumers';
import { test } from 'node:test';
import { firstParty } from '../src/platform/forms/first-party.ts';

const fields = { email: 'alex+test@example.invalid', message: 'A & B = 2 ☕' };
const accepted = { status: 'accepted', reference: crypto.randomUUID(), replayed: false };

// Exercise the browser adapter's wire contract independently of the persistence tests.
async function setup(t) {
  const requests = [];
  const receiver = { requests, status: 200, reply: accepted };
  let failure;
  const server = createServer((req, res) => {
    text(req)
      .then(body => {
        requests.push({ headers: req.headers, body });
        if (!receiver.reply) return res.destroy();
        res.writeHead(receiver.status, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(receiver.reply));
      })
      .catch(error => {
        failure = error;
        res.destroy();
      });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.close();
    if (failure) throw failure;
  });
  const action = `http://127.0.0.1:${server.address().port}/enquiries`;
  const submit = firstParty();
  return {
    receiver,
    send: (values = fields, destination = action, attribution) =>
      submit(destination, values, AbortSignal.timeout(5000), attribution),
    action,
  };
}

test('only an unresolved submission reuses its key, regardless of field order', async t => {
  const { receiver, send } = await setup(t);
  receiver.reply = null;
  assert.deepEqual(await send(), { status: 'uncertain' });
  assert.equal(receiver.requests.length, 1);
  const [{ headers, body }] = receiver.requests;
  const key = headers['idempotency-key'];
  assert.match(key, /^[0-9a-f-]{36}$/);
  assert.equal(headers.accept, 'application/json');
  assert.match(headers['content-type'], /^application\/x-www-form-urlencoded/);
  assert.deepEqual(Object.fromEntries(new URLSearchParams(body)), fields);

  receiver.reply = { ...accepted, replayed: true };
  assert.deepEqual(await send({ message: fields.message, email: fields.email }), receiver.reply);
  assert.equal(receiver.requests[1].headers['idempotency-key'], key);
  receiver.reply = accepted;
  assert.deepEqual(await send(), accepted);
  assert.notEqual(receiver.requests[2].headers['idempotency-key'], key);
});

test('an uncertain retry keeps its key but sends only current attribution', async t => {
  const { receiver, send, action } = await setup(t);
  receiver.status = 503;
  const campaign = { utm_source: 'newsletter' };
  await send(fields, action, campaign);
  await send();
  await send(fields, action, campaign);
  assert.equal(new Set(receiver.requests.map(({ headers }) => headers['idempotency-key'])).size, 1);
  assert.deepEqual(
    receiver.requests.map(({ body }) => Object.fromEntries(new URLSearchParams(body))),
    [{ ...fields, ...campaign }, fields, { ...fields, ...campaign }],
  );
});

test('changing either control or the destination creates a fresh intent', async t => {
  const { receiver, send, action } = await setup(t);
  receiver.status = 503;
  const edited = { ...fields, message: 'A different request' };
  const corrected = { ...edited, email: 'alex@example.org' };
  await send();
  await send(edited);
  await send(corrected);
  await send(corrected, `${action}/other`);
  assert.equal(new Set(receiver.requests.map(({ headers }) => headers['idempotency-key'])).size, 4);
});

test('conflicts and field rejections are distinct from ambiguous replies', async t => {
  const { receiver, send } = await setup(t);
  for (const [status, reply] of [
    [503, accepted],
    [200, { ...accepted, replayed: 'false' }],
    [200, { ...accepted, reference: '' }],
    [200, { ...accepted, errors: ['email'] }],
    [422, { status: 'rejected', fields: ['unknown'] }],
    [422, { status: 'rejected', fields: ['email', ['message']] }],
  ]) {
    receiver.status = status;
    receiver.reply = reply;
    assert.deepEqual(await send(), { status: 'uncertain' });
  }
  for (const status of [409, 413, 422]) {
    receiver.status = status;
    receiver.reply = { status: 'rejected', fields: [] };
    assert.deepEqual(await send(), { status: 'rejected', reason: 'generic' });
  }
  receiver.status = 422;
  receiver.reply = { status: 'rejected', fields: ['message'] };
  assert.deepEqual(await send(), { status: 'rejected', reason: 'fields', fields: ['message'] });
});
