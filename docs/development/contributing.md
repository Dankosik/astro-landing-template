# Contributing

Keep work on a task branch. For a repository with an upstream, refresh the base before branching and before final validation. Give concurrent writers separate worktrees. Stage only owned paths. Preserve local changes and keep publication separate from implementation.

## Reproduce the CI job

Start from a clean checkout. Run `mise install` for Node, Caddy, actionlint and Lychee as pinned in [the tool versions](../../.tool-versions). Put those tools and the pnpm version in `package.json` on your PATH. Start Docker for the container stage. The [workflow](../../.github/workflows/ci.yml) runs these commands in order on Ubuntu.

```sh
actionlint
lychee --offline --include-fragments README.md AGENTS.md docs
pnpm install --frozen-lockfile
pnpm check
pnpm exec playwright install --with-deps chromium
pnpm test:browser
pnpm test:container
```

With browser system dependencies already installed, `pnpm exec playwright install chromium` is sufficient. The job needs no production origin, secrets or live destinations. New commits cancel older runs for that pull request.

CI rejects focused Playwright tests. It keeps traces of failed browser tests for three days in the `playwright-traces` artifact. Cold-load measurements disable tracing to avoid changing their timings. Use synthetic data only. Extract the artifact and open a trace locally with `pnpm exec playwright show-trace path/to/trace.zip`.

## Choose the smallest meaningful check

* `pnpm check:quick` runs source checks, root type checking and the import boundary and receiver tests. It needs no Caddy, Chromium or Docker. It does not rebuild `.checks/` or type-check the replacement sites.
* `pnpm check:types` runs Astro's strictest type checks on the root project. Shared test helpers and the fixture builder run directly on Node 24. Use erasable TypeScript, type-only imports and explicit `.ts` extensions for modules that Node loads.
* `pnpm check` checks source and types, builds the site and [all fixture profiles](../browser.md#optional-capabilities) in preview and production, then runs the Node tests, including [import boundaries](../architecture/README.md#checking-imports), receiver recovery and native Caddy. It needs Caddy even without a browser. The alternate sites are type-checked inside their assembled roots so imports resolve against the copied platform.
* Inspect `.checks/{preview,production}` for the current site and `.checks/<name>/{preview,production}` for replacements. Use `pnpm build:fixtures consultancy integrated` for a focused rebuild. Run the full build before starting Playwright, which starts servers for every profile. Use `pnpm build` separately to produce `dist/`. Never deploy `.checks/`.
* After a successful check, rerun a single suite against the same files, for example `node --test tests/contracts.test.mjs` or `pnpm test:browser tests/site.spec.ts`. If source changed, rebuild with `pnpm check` first. The [browser checks](../browser.md) start their own loopback servers. `just test-e2e` runs check and browser once each.
* `pnpm test:container` packages isolated copies of the current site and fixtures with forms, dialogs or consent controls in both modes and repeats the [delivery checks](../delivery.md) against running containers. If Docker is unavailable, report this stage as unverified.
* For workflow changes run `actionlint`. For documentation changes run the offline Lychee command above to check local links and fragments, then follow the edited path as a new adopter. External links need separate verification.

## Check source files

Run `pnpm check:source` for a read-only pass. Biome checks JavaScript, TypeScript, CSS (including Tailwind directives), JSON and Astro markup. Prettier with its Astro plugin formats `.astro` files, including their frontmatter. Use `pnpm format` or `just format` to rewrite formatting and organize imports, then review the diff. Biome's full Astro parser is experimental. When upgrading, check the fixture pages and confirm a second formatting pass makes no changes.

Biome also checks import cycles, Astro directives, accessible controls, event handling and Playwright usage. Review the selected experimental rules in [biome.json](../../biome.json) when upgrading. Two local exceptions document escaped JSON-LD and the fixed observation window in the performance test.

[Oxlint](../../.oxlintrc.json) checks promise handling in TypeScript and the Node receiver. Handle rejections in event listeners and HTTP callbacks. Keep external data as `unknown` until it has been checked. The stricter checks for unsafe uses of `any` run on the site, configs and test helpers at the root. Each replacement gets the same checks on `src/site` and its optional `src/content.config.ts` after assembly, when its platform imports and generated collection types resolve.

For a focused review of complex functions run `pnpm exec biome lint --only=noExcessiveCognitiveComplexity src receiver tests`. Use the findings to review control flow and preserve the behavior covered by tests. This advisory check is outside CI.

Knip follows package commands, Astro routes and configuration, Playwright and Node tests. Fixture pages and collection configs are additional entry points. Their relative `../platform/*` imports map to the shared source because the fixture build copies the platform beside each product. Caddy is an external binary pinned in `.tool-versions`, so Knip skips that binary when checking package declarations.

Remove unused sample modules and dependencies. A package used solely by a retained fixture can move to `devDependencies`. Files in `public/` ship even without imports. Inspect the built files and keep the replacement site's asset checks independent of Knip.

## Maintain pinned dependencies

[Dependabot](../../.github/dependabot.yml) checks pnpm dependencies and GitHub Actions weekly. It groups related minor and patch updates and leaves major upgrades separate. Review the lockfile and run the frozen install. Keep action references pinned to full commit hashes. Update Caddy and its image digest together using the [delivery procedure](../delivery.md).

## Evaluate a proposed change

Name the product task or failure. Show the observation that changes when the fix is present, and keep a working control. Separate checks against test doubles from real HTTP and browser behavior. Never use live commercial destinations in automated checks.

When replacing a sample in a product copy, adapt product assertions alongside the new visitor journey. When evolving this template, preserve the original simple path. Keep future proposals separate from verified behavior in the handoff.
