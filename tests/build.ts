import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { examples, fixtureTime, modes, products } from './products.ts';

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
  const example = examples.find(candidate => candidate === product);
  if (selected.length && !selected.includes(name)) continue;
  const fixture = name !== 'site';
  const env = { ...process.env };
  if (fixture) {
    rmSync(root, { recursive: true, force: true });
    for (const path of [
      'astro.config.ts',
      'tests/astro.check.ts',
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
    const lint = ['src/site'];
    if (existsSync(`${source}/content.config.ts`)) {
      env.CONTENT_BUILD_TIME = fixtureTime;
      cpSync(`${source}/content.config.ts`, `${root}/src/content.config.ts`);
      lint.push('src/content.config.ts');
    }
    if (existsSync(`${source}/content`)) {
      cpSync(`${source}/content`, `${root}/src/content`, { recursive: true });
    }
    if (example?.attribution || example?.collector) {
      cpSync('tests/fixtures/options', `${root}/src/site`, { recursive: true });
    }
    if (example?.receiver) cpSync('tests/fixtures/integrated', `${root}/src/site`, { recursive: true });
    cpSync(`${source}/public`, `${root}/public`, { recursive: true });
    execFileSync('astro', ['check', '--minimumFailingSeverity', 'warning'], {
      cwd: root,
      stdio: 'inherit',
      env,
    });
    // Fixture imports need the copied platform and Astro's generated collection types.
    execFileSync('oxlint', ['--no-ignore=vcs', ...lint], { cwd: root, stdio: 'inherit' });
  }

  mkdirSync(root, { recursive: true });
  for (const mode of modes) {
    console.log(`Building ${name} (${mode})`);
    const report = resolve(root, `${mode}.modules.json`);
    rmSync(report, { force: true });
    const outDir = fixture ? mode : `${root}/${mode}`;
    execFileSync('astro', ['build', '--config', 'tests/astro.check.ts', '--outDir', outDir], {
      cwd: fixture ? root : '.',
      stdio: 'inherit',
      env: {
        ...env,
        MODULE_REPORT: report,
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
