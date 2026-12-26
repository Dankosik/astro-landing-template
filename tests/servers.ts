import { products } from './products.mjs';

export const servers = products.flatMap(({ name, root }, product) =>
  ['preview', 'production'].map((mode, profile) => {
    const port = 4391 + 2 * product + profile;
    return { name, mode, root: `${root}/${mode}`, port, origin: `http://127.0.0.1:${port}` };
  }),
);
