import { once } from 'node:events';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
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
  let handlerError: Error | undefined;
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
      if (handlerError) throw handlerError;
    },
  };
  const allowed = ['email', 'message'];
  if (allowCampaign) allowed.push('utm_source', 'utm_medium', 'utm_campaign');

  function html(res: ServerResponse, heading: string, detail = '') {
    return res.writeHead(200, { 'Content-Type': 'text/html' }).end(`<h1>${heading}</h1><p>${detail}</p>`);
  }

  async function json(res: ServerResponse, status: number, data: unknown) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    if (receiver.mode === 'delayed') {
      res.flushHeaders();
      await pending.promise;
    }
    res.end(JSON.stringify(data));
  }

  function validBody(body: string) {
    const fields = new URLSearchParams(body);
    return (
      fields.has('email') &&
      fields.has('message') &&
      [...fields.keys()].every(key => allowed.includes(key) && fields.getAll(key).length === 1)
    );
  }

  function redirectTarget(res: ServerResponse, path: string | undefined) {
    // Following an unexpected redirect would yield a convincing but unrelated acknowledgement.
    if (path === '/other') return json(res, 200, acknowledgement);
    if (path === '/thanks') return html(res, 'Submission accepted');
    if (path === '/error') {
      return html(res, 'Check your email address', 'Go back, correct your email address and submit again.');
    }
    return res.writeHead(404).end();
  }

  async function handle(req: IncomingMessage, res: ServerResponse) {
    if (receiver.mode !== 'no-cors') res.setHeader('Access-Control-Allow-Origin', origin);
    if (req.method === 'GET') return redirectTarget(res, req.url);
    if (req.method !== 'POST' || req.url !== '/s/test') return res.writeHead(404).end();

    const enhanced = req.headers.accept === 'application/json';
    const body = await text(req);
    receiver.requests.push({ origin: req.headers.origin, referer: req.headers.referer, enhanced, body });
    if (
      req.headers['content-type']?.split(';')[0] !== 'application/x-www-form-urlencoded' ||
      !validBody(body)
    ) {
      return res.writeHead(400).end();
    }

    return respond(res, enhanced);
  }

  function respond(res: ServerResponse, enhanced: boolean) {
    const redirect = (location: string) => res.writeHead(303, { Location: location }).end();
    switch (receiver.mode) {
      case 'rejected':
        return enhanced ? json(res, 422, refusal) : redirect('/error');
      case 'limited':
        return json(res, 429, { code: 429, message: 'Wait 15 seconds before making another request' });
      case 'lost-before':
        return res.destroy();
      case 'html':
        return html(res, 'Maintenance');
      case 'malformed':
        return res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"code":200,');
      case 'incomplete':
        return json(res, 200, { code: 200 });
      case 'conflict':
        return json(res, 200, { ...acknowledgement, errors: refusal.errors });
      case 'server':
        return json(res, 503, acknowledgement);
      case 'redirect':
        return redirect('/other');
      case 'lost-after':
        receiver.accepted++;
        return res.destroy();
      case 'delayed':
      case 'no-cors':
      case 'accepted':
        receiver.accepted++;
        return enhanced ? json(res, 200, acknowledgement) : redirect('/thanks');
      default:
        throw new Error(`Unknown receiver mode: ${receiver.mode}`);
    }
  }
  const server = createServer((req, res) => {
    handle(req, res).catch((error: unknown) => {
      // An interrupted body is expected. Surface fixture failures during teardown.
      if (req.complete) handlerError = new Error('Receiver failed to handle a request', { cause: error });
      res.destroy();
    });
  });
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a TCP listener');
  receiver.action = `http://127.0.0.1:${address.port}/s/test`;
  return receiver;
}
