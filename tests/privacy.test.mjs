import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { text } from 'node:stream/consumers';
import { test } from 'node:test';
import { campaignFields } from '../src/platform/attribution/campaign.ts';
import { postEvent } from '../src/platform/measurement/plausible-event.ts';

test('the adapter sends only named Plausible fields to the event route', async t => {
  const requests = [];
  const collector = createServer((request, response) => {
    text(request)
      .then(body => {
        requests.push({ method: request.method, url: request.url, headers: request.headers, body });
        response.writeHead(202, { 'Content-Type': 'application/json' }).end('{}');
      })
      .catch(() => response.destroy());
  });
  collector.listen(0, '127.0.0.1');
  await once(collector, 'listening');
  t.after(() => collector.close());
  const site = {
    origin: `http://127.0.0.1:${collector.address().port}`,
    domain: 'studio.example',
    page: 'quote',
    locale: 'de',
    cta: 'estimate',
    url: 'https://studio.example/?utm_source=private',
    props: { message: 'never attach me' },
  };
  const signal = AbortSignal.timeout(5000);
  await postEvent(site, 'CTA Click', signal);
  await postEvent(site, 'Lead Accepted', signal);
  await postEvent(site, 'unapproved', signal);
  await postEvent(site, 'toString', signal);
  await postEvent(site, ['CTA Click'], signal);
  assert.equal(requests.length, 2);
  for (const { method, url, headers } of requests) {
    assert.equal(method, 'POST');
    assert.equal(url, '/api/event');
    assert.equal(headers['content-type'], 'application/json');
    assert.ok(headers['user-agent']);
    assert.equal(headers.referer, undefined);
    assert.equal(headers.cookie, undefined);
  }
  const expected = { domain: 'studio.example', url: 'https://studio.example/quote' };
  const props = { page: 'quote', locale: 'de' };
  assert.deepEqual(
    requests.map(r => JSON.parse(r.body)),
    [
      { ...expected, name: 'CTA Click', props: { ...props, cta: 'estimate' } },
      { ...expected, name: 'Lead Accepted', props },
    ],
  );
});

test('the product chooses the exact campaign field names and values', () => {
  const policy = { source: ['paper', 'site'], edition: ['spring sale'] };
  const campaign = '?source=paper&edition=spring+sale';
  assert.deepEqual(campaignFields(`${campaign}&gclid=123&email=private&source[]=site`, policy), {
    source: 'paper',
    edition: 'spring sale',
  });
  for (const search of [
    '?source=paper',
    '?source=paper&edition=autumn',
    '?source=&edition=spring+sale',
    '?source=paper%ZZ&edition=spring+sale',
    '?source=paper&edition=spring+sale%FF',
    `${campaign}&source=paper`,
    `${campaign}&sour%63e=site`,
    `${campaign}&extra=${'x'.repeat(2048)}`,
  ]) {
    assert.equal(campaignFields(search, policy), undefined);
  }
});
