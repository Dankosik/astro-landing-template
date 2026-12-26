import { once } from 'node:events';
import { createServer } from 'node:http';
import { text } from 'node:stream/consumers';

type ReceiverMode =
  | 'accepted'
  | 'rejected'
  | 'limited'
  | 'lost-before'
  | 'lost-after'
  | 'html'
  | 'malformed'
  | 'incomplete'
  | 'conflict'
  | 'server'
  | 'redirect'
  | 'delayed'
  | 'no-cors';

interface Receiver {
  mode: ReceiverMode;
  action: string;
  requests: { origin: string | undefined; referer: string | undefined; enhanced: boolean; body: string }[];
  readonly observed: number;
  accepted: number;
  release(): void;
  close(): Promise<void>;
}

const acknowledgement = {
  code: 200,
  status: 'success',
  title: 'Thank you!',
  message: 'Submission accepted.',
};
const refusal = {
  code: 422,
  status: 'error',
  title: 'Validation Failed',
  message: 'Check your email address.',
  errors: { email: { message: 'Enter a valid email address.', rule: 'email' } },
};

// Each test owns a separate loopback server and supplies only synthetic data.
export async function startReceiver({
  origin,
  port = 0,
  allowCampaign = false,
}: {
  origin: string;
  port?: number;
  allowCampaign?: boolean;
}) {
  const pending = Promise.withResolvers<void>();
  const receiver: Receiver = {
    mode: 'accepted',
    action: '',
    requests: [],
    get observed() {
      return this.requests.length;
    },
    accepted: 0,
    release: () => pending.resolve(),
    async close() {
      const closed = once(server, 'close');
      server.close();
      server.closeAllConnections();
      receiver.release();
      await closed;
    },
  };
  const server = createServer(async (req, res) => {
    const html = (heading: string, detail = '') =>
      res.writeHead(200, { 'Content-Type': 'text/html' }).end(`<h1>${heading}</h1><p>${detail}</p>`);
    const json = async (status: number, data: unknown) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      if (receiver.mode === 'delayed') {
        res.flushHeaders();
        await pending.promise;
      }
      res.end(JSON.stringify(data));
    };
    const redirect = (location: string) => res.writeHead(303, { Location: location }).end();
    if (receiver.mode !== 'no-cors') res.setHeader('Access-Control-Allow-Origin', origin);
    // Following an unexpected redirect would yield a convincing but unrelated acknowledgement.
    if (req.method === 'GET' && req.url === '/other') return json(200, acknowledgement);
    if (req.method === 'GET' && req.url === '/thanks') return html('Submission accepted');
    if (req.method === 'GET' && req.url === '/error') {
      return html('Check your email address', 'Go back, correct your email address and submit again.');
    }
    if (req.method !== 'POST' || req.url !== '/s/test') return res.writeHead(404).end();

    const enhanced = req.headers.accept === 'application/json';
    const body = await text(req);
    receiver.requests.push({ origin: req.headers.origin, referer: req.headers.referer, enhanced, body });
    const fields = new URLSearchParams(body);
    const allowed = ['email', 'message'];
    if (allowCampaign) allowed.push('utm_source', 'utm_medium', 'utm_campaign');
    if (
      req.headers['content-type']?.split(';')[0] !== 'application/x-www-form-urlencoded' ||
      [...fields.keys()].some(key => !allowed.includes(key) || fields.getAll(key).length !== 1) ||
      !fields.has('email') ||
      !fields.has('message')
    ) {
      return res.writeHead(400).end();
    }

    switch (receiver.mode) {
      case 'rejected':
        return enhanced ? json(422, refusal) : redirect('/error');
      case 'limited':
        return json(429, { code: 429, message: 'Wait 15 seconds before making another request' });
      case 'lost-before':
        return res.destroy();
      case 'html':
        return html('Maintenance');
      case 'malformed':
        return res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"code":200,');
      case 'incomplete':
        return json(200, { code: 200 });
      case 'conflict':
        return json(200, { ...acknowledgement, errors: refusal.errors });
      case 'server':
        return json(503, acknowledgement);
      case 'redirect':
        return redirect('/other');
      case 'lost-after':
        receiver.accepted++;
        return res.destroy();
      case 'delayed':
      case 'no-cors':
      case 'accepted':
        receiver.accepted++;
        return enhanced ? json(200, acknowledgement) : redirect('/thanks');
      default:
        throw new Error(`Unknown receiver mode: ${receiver.mode}`);
    }
  });
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a TCP listener');
  receiver.action = `http://127.0.0.1:${address.port}/s/test`;
  return receiver;
}
