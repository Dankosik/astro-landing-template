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
  const server = createServer((req, res) => {
    const { method, url, headers } = req;
    text(req)
      .then(body => {
        collector.requests.push({ method, url, headers, body });
        res.writeHead(method === 'POST' && url === '/api/event' ? collector.status : 404).end();
      })
      .catch(() => res.destroy());
  });
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  return collector;
}
