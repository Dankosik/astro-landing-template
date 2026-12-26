import { once } from 'node:events';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import { text } from 'node:stream/consumers';

// Inspect the request that actually arrived through the proxy, including browser-added headers.
export async function startCollector(port: number) {
  const requests: {
    method: string | undefined;
    url: string | undefined;
    headers: IncomingHttpHeaders;
    body: string;
  }[] = [];
  const collector = {
    status: 202,
    requests,
    async close() {
      const closed = once(server, 'close');
      server.close();
      server.closeAllConnections();
      await closed;
    },
  };
  const server = createServer(async (req, res) => {
    const { method, url, headers } = req;
    collector.requests.push({ method, url, headers, body: await text(req) });
    if (method !== 'POST' || url !== '/api/event') return res.writeHead(404).end();
    return res.writeHead(collector.status).end();
  });
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  return collector;
}
