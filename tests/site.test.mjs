import { registerDocuments } from './documents.mjs';
import { products } from './products.ts';
import { registerSharing } from './sharing.mjs';

const site = products.find(product => product.name === 'site');
await registerDocuments(site);
registerSharing(site);
