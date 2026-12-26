import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { type Acceptance, confirmation, type Field, isUuid, type Outcome, validate } from './enquiry.ts';
import { openStore, save } from './store.ts';

const db = openStore();
const maxBytes = 32 * 1024;

async function submit(req: IncomingMessage, res: ServerResponse) {
  const enhanced = req.headers.accept === 'application/json';
  const key = req.headers['idempotency-key'];
  let lang: 'en' | 'de' = 'en';
  function reply(code: number, outcome: Outcome) {
    const type = enhanced ? 'application/json' : 'text/html';
    res.writeHead(code, { 'Content-Type': `${type}; charset=utf-8` });
    res.end(enhanced ? JSON.stringify(outcome) : confirmation(lang, outcome));
  }
  function reject(code: number, fields: Field[] = []) {
    if (!req.complete) {
      res.shouldKeepAlive = false;
      req.resume();
    }
    reply(code, { status: 'rejected', fields });
  }
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin') return reject(403);
  if (key !== undefined && !isUuid(key)) return reject(400);
  if (enhanced !== (key !== undefined)) return reject(400);
  const type = req.headers['content-type']?.split(';')[0]?.trim().toLowerCase();
  if (type !== 'application/x-www-form-urlencoded') return reject(415);
  if (Number(req.headers['content-length']) > maxBytes) return reject(413);

  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    if (!Buffer.isBuffer(chunk)) return reject(400);
    bytes += chunk.length;
    if (bytes > maxBytes) return reject(413);
    chunks.push(chunk);
  }
  const data = new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
  if (data.get('lang') === 'de') lang = 'de';
  const validated = validate(data);
  if ('fields' in validated) return reject(422, validated.fields);

  let result: Acceptance | null;
  try {
    result = save(db, key?.toLowerCase() ?? null, validated.payload);
  } catch {
    console.error('Could not confirm enquiry storage.');
    return reply(503, { status: 'uncertain' });
  }
  if (!result) return reject(409);
  reply(200, result);
}

const deadlines = { requestTimeout: 5000, headersTimeout: 5000, connectionsCheckingInterval: 500 };
const server = createServer(deadlines, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.url === '/readyz' && req.method === 'GET') {
    try {
      db.exec(
        'BEGIN IMMEDIATE; SELECT reference, acceptedAt, intent, payload FROM enquiries LIMIT 0; ROLLBACK',
      );
      res.writeHead(204).end();
    } catch {
      if (db.isTransaction) db.exec('ROLLBACK');
      res.writeHead(503).end();
    }
  } else if (req.url === '/enquiries' && req.method === 'POST') {
    submit(req, res).catch(() => res.destroy());
  } else {
    res.writeHead(404).end();
  }
});
server.setTimeout(5000);
server.listen(Number(process.env.RECEIVER_PORT ?? 4499), '127.0.0.1', () => {
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a TCP listener');
  console.log(`Listening on 127.0.0.1:${address.port}`);
});

function shutdown() {
  server.close(() => db.close());
  setTimeout(() => server.closeAllConnections(), 6000).unref();
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
