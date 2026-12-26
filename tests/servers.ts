import { examples, modes, products } from './products.ts';

const firstPort = 4391;
export const servers = products.flatMap(({ name, root, form, dialogs }, product) =>
  modes.map((mode, profile) => {
    const port = firstPort + modes.length * product + profile;
    return { name, mode, form, dialogs, root: `${root}/${mode}`, port, origin: `http://127.0.0.1:${port}` };
  }),
);

type Server = (typeof servers)[number];

export function serverFor(name: Server['name'], mode: Server['mode']) {
  const server = servers.find(s => s.name === name && s.mode === mode);
  if (!server) throw new Error(`Missing ${name} server: ${mode}`);
  return server;
}

const port = firstPort + servers.length;
export const unconfigured = {
  ...serverFor('forms', 'production'),
  port,
  origin: `http://127.0.0.1:${port}`,
};

export const exampleServers = examples.flatMap(example =>
  modes.map((mode, profile) => {
    const port = example.port + profile;
    return {
      ...example,
      mode,
      port,
      root: `${example.root}/${mode}`,
      origin: `http://127.0.0.1:${port}`,
    };
  }),
);

export function productServer(name: string, mode: string) {
  const server = exampleServers.find(s => s.name === name && s.mode === mode);
  if (!server) throw new Error(`Missing ${name} server: ${mode}`);
  return server;
}
