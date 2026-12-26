import { products } from './products.mjs';

const firstPort = 4391;
export const servers = products.flatMap(({ name, root, form }, product) =>
  ['preview', 'production'].map((mode, profile) => {
    const port = firstPort + 2 * product + profile;
    return { name, mode, form, root: `${root}/${mode}`, port, origin: `http://127.0.0.1:${port}` };
  }),
);

export function formServer(mode: string) {
  const server = servers.find(s => s.name === 'forms' && s.mode === mode);
  if (!server) throw new Error(`Missing forms server: ${mode}`);
  return server;
}

const port = firstPort + servers.length;
export const unconfigured = {
  ...formServer('production'),
  port,
  origin: `http://127.0.0.1:${port}`,
};
