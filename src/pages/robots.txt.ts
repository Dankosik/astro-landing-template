import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
  const discovery = site ? `Sitemap: ${new URL('/sitemap-index.xml', site)}\n` : '';
  return new Response(`User-agent: *\nAllow: /\n${discovery}`);
};
