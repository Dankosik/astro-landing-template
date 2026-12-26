import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import { examples, modes, products } from './products.ts';

process.env.ASTRO_TELEMETRY_DISABLED = '1';

// Keep the installed toolchain, but give each replacement its own Astro root.
// In particular, never overlay fixture files on the shipping pages or public/.
const selected = process.argv.slice(2);
const builds = [...products, ...examples];
for (const name of selected) {
  if (!builds.some(build => build.name === name)) throw new Error(`Unknown product: ${name}`);
}
for (const product of builds) {
  const { name, source, root } = product;
  const example = 'port' in product ? product : undefined;
  if (selected.length && !selected.includes(name)) continue;
  const fixture = name !== 'site';
  if (fixture) {
    rmSync(root, { recursive: true, force: true });
    for (const path of [
      'astro.config.ts',
      'tsconfig.json',
      '.oxlintrc.json',
      'package.json',
      'src/platform',
    ]) {
      cpSync(path, `${root}/${path}`, { recursive: true });
    }
    cpSync(`${source}/pages`, `${root}/src/pages`, { recursive: true });
    cpSync('src/pages/robots.txt.ts', `${root}/src/pages/robots.txt.ts`);
    cpSync(`${source}/site`, `${root}/src/site`, { recursive: true });
    for (const path of ['content.config.ts', 'content']) {
      if (existsSync(`${source}/${path}`)) {
        cpSync(`${source}/${path}`, `${root}/src/${path}`, { recursive: true });
      }
    }
    if (example?.attribution || example?.collector) {
      cpSync('tests/fixtures/options', `${root}/src/site`, { recursive: true });
    }
    if (example?.receiver) cpSync('tests/fixtures/integrated', `${root}/src/site`, { recursive: true });
    cpSync(`${source}/public`, `${root}/public`, { recursive: true });
    execFileSync('astro', ['check'], { cwd: root, stdio: 'inherit' });
    // Fixture imports resolve only after the product is assembled beside its platform.
    execFileSync('oxlint', ['--no-ignore=vcs', 'src/site'], { cwd: root, stdio: 'inherit' });
  }

  for (const mode of modes) {
    console.log(`Building ${name} (${mode})`);
    execFileSync('astro', ['build', '--outDir', fixture ? mode : `${root}/${mode}`], {
      cwd: fixture ? root : '.',
      stdio: 'inherit',
      env: {
        ...process.env,
        SITE_ENV: mode,
        SITE_ORIGIN: mode === 'production' ? 'https://landing.example' : '',
        PUBLIC_ACTION: product.form?.[mode] ?? '',
        PUBLIC_ORIGIN: mode === 'production' ? (example?.origin ?? '') : '',
        PUBLIC_ATTRIBUTION: example?.attribution ?? '',
        PUBLIC_MEASURE: example?.collector ? 'on' : '',
        PUBLIC_FIRST_PARTY: example?.receiver && mode === 'production' ? 'on' : '',
      },
    });
  }
}
