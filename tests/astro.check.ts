import { hash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { relative, sep } from 'node:path';
import config from '../astro.config';

// Only fixture builds load this configuration. Keep evidence outside the served tree.
export default {
  ...config,
  vite: {
    ...config.vite,
    plugins: [
      ...(config.vite?.plugins ?? []),
      {
        name: 'client-module-evidence',
        enforce: 'post',
        // Vite can still rewrite dynamic imports during generateBundle.
        writeBundle(_, bundle) {
          if (this.environment.config.consumer !== 'client') return;
          const source = (id: string) => {
            if (id.startsWith('\0')) return id;
            const path = relative(process.cwd(), id).replaceAll(sep, '/');
            // Identify an Astro script by its owning file, independent of the loader query.
            const [file, query] = path.split('?');
            const params = new URLSearchParams(query);
            if (!file?.endsWith('.astro') || params.get('type') !== 'script') return path;
            const index = params.get('index');
            return index && index !== '0' ? `${file}#${index}` : file;
          };
          const chunks = [];
          for (const chunk of Object.values(bundle)) {
            if (chunk.type !== 'chunk') continue;
            chunks.push({
              url: `/${chunk.fileName}`,
              entry: chunk.isEntry && chunk.facadeModuleId ? source(chunk.facadeModuleId) : null,
              // Tree-shaken modules can still appear in moduleIds. Import-only entries
              // can also render zero bytes, so their identities are recorded separately.
              sources: Object.entries(chunk.modules)
                .filter(([, info]) => info.renderedLength > 0)
                .map(([id]) => source(id)),
              digest: hash('sha256', chunk.code),
            });
          }
          const output = process.env.MODULE_REPORT;
          if (!output) throw new Error('Missing MODULE_REPORT');
          writeFileSync(output, JSON.stringify(chunks, null, 2));
        },
      },
    ],
  },
} satisfies typeof config;
