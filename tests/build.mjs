import { execFileSync } from 'node:child_process';
import { cpSync, rmSync } from 'node:fs';
import { products } from './products.mjs';

process.env.ASTRO_TELEMETRY_DISABLED = '1';

// Keep the installed toolchain, but give each replacement its own Astro root.
// In particular, never overlay fixture files on the shipping pages or public/.
for (const { name, source, root } of products) {
  const fixture = name !== 'site';
  if (fixture) {
    rmSync(root, { recursive: true, force: true });
    for (const path of ['astro.config.ts', 'tsconfig.json', 'package.json', 'src/platform']) {
      cpSync(path, `${root}/${path}`, { recursive: true });
    }
    cpSync(`${source}/pages`, `${root}/src/pages`, { recursive: true });
    cpSync('src/pages/robots.txt.ts', `${root}/src/pages/robots.txt.ts`);
    cpSync(`${source}/site`, `${root}/src/site`, { recursive: true });
    cpSync(`${source}/public`, `${root}/public`, { recursive: true });
    execFileSync('astro', ['check'], { cwd: root, stdio: 'inherit' });
  }

  for (const mode of ['preview', 'production']) {
    console.log(`Building ${name} (${mode})`);
    execFileSync('astro', ['build', '--outDir', fixture ? mode : `${root}/${mode}`], {
      cwd: fixture ? root : '.',
      stdio: 'inherit',
      env: {
        ...process.env,
        SITE_ENV: mode,
        SITE_ORIGIN: mode === 'production' ? 'https://landing.example' : '',
      },
    });
  }
}
