import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { documentMarkdown } from './src/platform/markdown/document';
import { productionOrigin } from './src/platform/seo/origin';
import { isIndexable } from './src/site/indexing';

const site = productionOrigin(process.env.SITE_ENV, process.env.SITE_ORIGIN);

export default defineConfig({
  ...(site && { site }),
  output: 'static',
  trailingSlash: 'always',
  compressHTML: true,
  build: { inlineStylesheets: 'never' },
  markdown: { syntaxHighlight: false, processor: documentMarkdown },
  integrations: site ? [sitemap({ filter: url => isIndexable(new URL(url).pathname) })] : [],
  vite: { plugins: [tailwindcss()], build: { assetsInlineLimit: 0 } },
});
