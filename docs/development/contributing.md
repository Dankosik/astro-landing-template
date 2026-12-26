# Contributing

Keep work on a task branch. For a repository with an upstream, refresh the base before branching and before final validation. Give concurrent writers separate worktrees. Stage only owned paths. Preserve local changes and keep publication separate from implementation.

## Reproduce the CI job

Start from a clean checkout. Use the Node and Caddy releases in `.tool-versions` (`mise install`) and the pnpm version in `package.json`. Put all three on your PATH. Start Docker for the container stage. The [workflow](../../.github/workflows/ci.yml) runs these commands in order on Ubuntu.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install --with-deps chromium
pnpm check
pnpm test:browser
pnpm test:container
```

With browser system dependencies already installed, `pnpm exec playwright install chromium` is sufficient. The job needs no production origin, secrets or live destinations. It publishes nothing.

## Choose the smallest meaningful check

* `pnpm check` checks source and types, builds the site and three test products in preview and production, then runs the Node tests, including [import boundaries](../architecture/README.md#checking-imports) and native Caddy. It needs Caddy even without a browser. The alternate sites are type-checked inside their assembled roots so imports resolve against the copied platform.
* Inspect `.checks/{preview,production}` for the current site and `.checks/{text,media,forms}/{preview,production}` for replacements. Use `pnpm build` separately to produce `dist/`. Never deploy `.checks/`.
* After a successful check, rerun a single suite against the same files, for example `node --test tests/contracts.test.mjs` or `pnpm test:browser tests/site.spec.ts`. If source changed, rebuild with `pnpm check` first. The [browser checks](../browser.md) start their own loopback servers. `just test-e2e` runs check and browser once each.
* `pnpm test:container` packages isolated copies of the current site and the form fixture in both modes and repeats the [delivery checks](../delivery.md) against running containers. If Docker is unavailable, report this stage as unverified.
* For documentation changes, follow the edited path as a new adopter and verify the relevant commands and links. Keep implementation details in the source and manifests.

## Check source files

Run `pnpm check:source` for a read-only pass. It also runs first in `pnpm check`. Biome checks JavaScript, TypeScript, CSS (including Tailwind directives) and JSON. Prettier with its Astro plugin formats `.astro` files, including their frontmatter. Both respect the generated directories in `.gitignore`. Use `pnpm format` or `just format` to rewrite formatting and organize imports, then review the diff.

Knip follows package commands, Astro routes and configuration, Playwright and Node tests. Fixture pages are additional entry points. Their relative `../platform/*` imports map to the shared source because the fixture build copies the platform beside each product. Caddy is an external binary pinned in `.tool-versions`, so Knip skips that binary when checking package declarations.

Remove unused sample modules and dependencies. A package used solely by a retained fixture can move to `devDependencies`. Files in `public/` ship even without imports. Inspect the built files and keep the replacement site's asset checks independent of Knip.

## Evaluate a proposed change

Name the product task or failure. Show the observation that changes when the fix is present, and keep a working control. Separate checks against test doubles from real HTTP and browser behavior. Never use live commercial destinations in automated checks.

When replacing a sample in a product copy, adapt product assertions alongside the new visitor journey. When evolving this template, preserve the original simple path. Keep future proposals separate from verified behavior in the handoff.
