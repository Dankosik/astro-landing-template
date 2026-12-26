# Contributing

Keep work on a task branch. For a repository with an upstream, refresh the base before branching and before final validation. Give concurrent writers separate worktrees. Stage only owned paths. Preserve local changes and keep publication separate from implementation.

## Set up a clean copy

Run `mise install` for [Node, Caddy, actionlint and Lychee](../../.tool-versions). Put the tools you need and the pnpm version in [package.json](../../package.json) on your PATH. In the repository root run `pnpm install --frozen-lockfile`. For browser checks install full Chromium with `pnpm exec playwright install chromium` if system dependencies are present. On Ubuntu the [CI command](#reproduce-the-ci-job) includes those dependencies.

## Choose the smallest meaningful check

[Package scripts](../../package.json) define the commands. The [Just shortcuts](../../justfile) are optional. See [development and verification](../architecture/engineering-environment.md) for how the checks share assertions.

| Task | Run | What it covers |
| --- | --- | --- |
| Check a source edit | `pnpm check:quick` | Source, root types, import boundaries, the test recipient, form adapters and privacy. No site build, replacement type checks, Caddy, browser or Docker. |
| Verify the current site | `pnpm check:site` | Rebuilds preview and production, checks documents, sharing and product assertions, then runs the product journey and shared page checks. Requires Caddy and Chromium. Run quick checks separately for source diagnostics. |
| Inspect existing site files | `node --test tests/site.test.mjs tests/product.test.mjs tests/product-sharing.test.mjs` | Repeats only the site artifact checks. No rebuild or browser. |
| Repeat the browser checks on those files | `pnpm test:browser --project=product` | Uses the same two Caddy hosts. Append `tests/product.spec.ts` for the journey alone or `tests/site.spec.ts` for the shared site checks. |
| Change the [first-party receiver](../receiver.md) | `node --test tests/first-party.test.mjs` | Starts the real service on loopback with temporary SQLite storage. Checks interruption, replay and restart without the browser or a site build. The quick recipient is a stand-in. |
| Verify shared changes or the complete template | `pnpm check`, then `pnpm test:browser`, then `pnpm test:container` | Source and types, all profiles in both modes, all Node suites including native Caddy, both browser projects and [container delivery](../delivery.md). Requires Caddy, Chromium and a running Docker engine. Report any unavailable stage as unverified. |

Inspect `.checks/{preview,production}` for the site and `.checks/<name>/{preview,production}` for replacements. After changing source, rebuild with the appropriate check above. When diagnosing a damaged file, rerun against it **before** rebuilding. A rerun cannot show that existing output matches the source. Never deploy `.checks/`. Use `pnpm build` separately to write [delivery output](../delivery.md) to `dist/`.

For a focused fixture rebuild use `pnpm build:fixtures consultancy integrated`. Before running the `template` project, prepare **all** profiles with `pnpm check`. You can then repeat a suite such as `pnpm test:browser --project=template tests/localization.spec.ts`. To repeat shared document and sharing checks across all profiles, run `node --test tests/site.test.mjs tests/contracts.test.mjs tests/sharing.test.mjs`. Unfiltered Playwright runs both projects. `just test-e2e` runs `pnpm check` and `pnpm test:browser` once each.

Native delivery uses port 4491. [Browser checks](../browser.md) start their own loopback servers, including 4391 and 4392 for the site. Schedule runs that share ports separately, even across worktrees. If a port is busy, stop your own listener or wait for its owner. Keep recipients separate and use only synthetic data and intercepted destinations.

## Reproduce the CI job

Start Docker for the container stage. The single [workflow job](../../.github/workflows/ci.yml) runs these commands in order on Ubuntu.

```sh
actionlint
caddy validate --config deploy/Caddyfile
lychee --offline --include-fragments README.md AGENTS.md docs
pnpm install --frozen-lockfile
pnpm check
pnpm exec playwright install --with-deps chromium
pnpm test:browser
pnpm test:container
```

The job keeps full Chromium. A shell-only install remains unverified on a clean CI runner. Caddy validation catches configuration errors early. The later HTTP tests check actual responses. The job needs no production origin, secrets or live destinations. New commits cancel older runs for that pull request.

CI rejects focused Playwright tests. It keeps traces of failed browser tests for three days in the `playwright-traces` artifact. Cold-load measurements disable tracing to avoid changing their timings. Use synthetic data only. Extract the artifact and open a trace locally with `pnpm exec playwright show-trace path/to/trace.zip`.

For workflow changes run `actionlint`. For documentation changes run the offline Lychee command above to check local links and fragments, then follow the edited path as a new adopter. External links need separate verification.

## Check source files

Use the project's TypeScript in your editor. [EditorConfig](../../.editorconfig) keeps Caddy tabs and four spaces in the Just recipes. Run `pnpm check:types --watch` during edits. The root and each assembled replacement use Astro's strictest configuration and fail on warnings. Hints are advisory. Replacement checks run inside their assembled roots so imports resolve against the copied platform. The receiver, test helpers and builder run directly on Node 24. Use erasable TypeScript, type-only imports and explicit `.ts` extensions for modules that Node loads.

Run `pnpm check:source` for a read-only pass. Biome formats JavaScript, TypeScript, CSS (including Tailwind directives) and JSON. It also checks Astro markup. Use Prettier with its Astro plugin for `.astro` files, including frontmatter.

For compact diagnostics try `pnpm exec biome check --reporter=concise tests/product.spec.ts` or `pnpm exec oxlint --format=unix tests/product.spec.ts`. Apply safe fixes to that file with `pnpm exec biome check --write tests/product.spec.ts`, then review `git diff -- tests/product.spec.ts`. For the whole tree, `pnpm format` or `just format` rewrites formatting and organizes imports. Review the diff. Biome's full Astro parser is experimental. When upgrading, check fixture pages and confirm a second pass makes no changes.

Biome checks import cycles, Astro directives, accessible controls and event handling. It flags missing Playwright awaits, focused tests, duplicate titles within a suite and invalid describe callbacks. Check custom Tailwind utilities against each product's theme yourself. A global stylesheet can report false conflicts in another product. Review the selected experimental rules in [biome.json](../../biome.json) when upgrading. Two local exceptions document escaped JSON-LD and the fixed observation window in the performance test.

[Oxlint](../../.oxlintrc.json) checks promise handling in TypeScript and JavaScript test modules. Handle rejections in event listeners and HTTP callbacks. Keep external data as `unknown` until it has been checked. The stricter checks for unsafe uses of `any` run on the site, receiver, configs and test helpers at the root. Each replacement gets the same checks on `src/site` and its optional `src/content.config.ts` after assembly, when its platform imports and generated collection types resolve.

For a focused review of complex functions run `pnpm exec biome lint --only=noExcessiveCognitiveComplexity src receiver tests`. Use the findings to review control flow and preserve the behavior covered by tests. This advisory check is outside CI.

Run ordinary `pnpm exec knip`. Production mode can flag required build dependencies as unused. Knip follows package commands, Astro routes and configuration, receiver entry points, Playwright and Node tests. Fixture pages and collection configs are additional entry points. Their relative `../platform/*` imports map to the shared source because the fixture build copies the platform beside each product. Caddy is an external binary pinned in `.tool-versions`, so Knip skips that binary when checking package declarations.

Remove unused sample modules and dependencies. A package used solely by a retained fixture can move to `devDependencies`. Files in `public/` ship even without imports. Inspect the built files and keep the replacement site's asset checks independent of Knip.

## Maintain pinned dependencies

Keep `@types/node` aligned with Node 24. Stay on TypeScript 6 until Astro diagnostics, generated types, editor support and compiler API consumers work together on the next major.

[Dependabot](../../.github/dependabot.yml) checks pnpm dependencies and GitHub Actions weekly. It groups related minor and patch updates and leaves major upgrades separate. Review the lockfile and run the frozen install. Keep action references pinned to full commit hashes. Update Caddy and its image digest together using the [delivery procedure](../delivery.md).

## Evaluate a proposed change

Name the product task or failure. Show the observation that changes when the fix is present, and keep a working control. Separate checks against test doubles from real HTTP and browser behavior. Never use live commercial destinations in automated checks.

Report the revision, commands, modes, action and observed result, including [browser conditions](../browser.md#review-the-visitor-journey) and unverified outcomes. Test totals depend on the pages and scenarios present. Elapsed times depend on the machine and load. Compare actual coverage by profile and mode before drawing conclusions from either number.

When replacing a sample in a product copy, adapt product assertions alongside the new visitor journey. When evolving this template, preserve the original simple path. Keep future proposals separate from verified behavior in the handoff.
