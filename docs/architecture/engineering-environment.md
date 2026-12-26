# Development and verification

An independent copy can rebuild its own site and verify the visitor's primary action with `pnpm check:site`. Template CI keeps the full set of replacement sites. [Contributing](../development/contributing.md#choose-the-smallest-meaningful-check) covers setup, commands and reruns. The [acceptance criteria](#how-to-accept-the-change) describe how to evaluate changes to these checks.

## Why start here

The Codex engineering study used `1b95fe2`. Its isolated Playwright experiment preserved 298 cases and detected a changed download. It ran the product journey alone, leaving the general page checks with the template. The Antigravity ecosystem study used `662e91d`, after the journal and portfolio landed. It identified gaps in Promise handling, import checks and accessibility coverage. Its proposed parallel build speedup was an estimate.

At `7d192f8`, [the builder](../../tests/build.ts) had 12 profiles and two modes. A full pass produced 24 builds. [Publication tests](../../tests/publication.test.mjs) built further variations. [Playwright](../../playwright.config.ts) configured 25 Caddy servers, including a deliberately unconfigured host. A developer changing one download needs only the two modes of one site.

With only `site` built at that revision, both text isolation assertions passed without a text build. Page discovery listed 41 cases and silently omitted the missing profiles. Today the [text suite](../../tests/text.test.mjs) and [shared page checks](../../tests/pages.ts) require evidence of each selected build before inspecting it.

## Who owns what

Keep the [existing dependency direction](README.md#dependency-direction). Astro builds static pages. Product pages compose the document and independent capabilities. Neither layer of the platform imports product code. A plain link or download still works without scripts, credentials, a receiver or third-party requests.

| Owner | Responsibility |
| --- | --- |
| Product team | Offer, routes, translations, content, design, assets, destinations and business policy. Declare optional behavior by route in [test settings](../../tests/products.ts) and assert every placement of the primary action in the [product journey](../../tests/product.spec.ts). |
| Shared checks | Apply the same document, sharing, resource, navigation and accessibility rules to each selected site. Inspect emitted files, HTTP responses and browser behavior independently. Keep product wording and destinations out of shared assertions. |
| Template maintainers | Keep replacement sites isolated, including their themes, collections, generated types, clocks and local recipients. Exercise adoption, removal and combinations of optional features. |
| Host and receiver operators | Configure actual HTTP policy, storage, recovery and release. A committed enquiry, a browser acknowledgement and downstream delivery are different observations. |

Keep expectations independent of the output. A newly emitted script must never grant itself permission. An expected download comes from the approved asset. A booking destination comes from the brief. Shared checks cannot infer either promise from the rendered link.

## Three ways to verify a change

Quick checks give source feedback without building a site. Product checks exercise the current site in preview and production. Full verification covers every profile, publication, native HTTP, browser projects and container delivery. [Choose a check](../development/contributing.md#choose-the-smallest-meaningful-check) according to the behavior at risk.

Run [the first-party suite](../../tests/first-party.test.mjs) directly when editing the receiver. It starts the service and checks SQLite, interruption, replay and restart. Keep its real timeout tests out of the quick path. The [quick receiver suite](../../tests/receiver.test.mjs) exercises a test recipient. Adding [form adapters](../../tests/form-adapter.test.mjs) and [privacy](../../tests/privacy.test.mjs) to the current quick suites gave 23 passing Node tests before any site build at `7d192f8`.

### One selection controls the whole product run

1. **Select before discovery.** Use the existing profile, mode and [server definitions](../../tests/servers.ts). Reuse `build:fixtures site`. Stop on build failure. Read only the selected outputs under `.checks/`. Keep the separate `dist/` build for delivery. Never publish test output.
2. **Require evidence before iterating.** For each selected mode [require the home page, 404 and declared routes](../../tests/output.ts) before registering page checks. A missing build must name the profile, mode, path and rebuild command. A missing unselected fixture is irrelevant.
3. **Share the assertions.** The [site suite](../../tests/site.test.mjs) passes the selected product to the [document](../../tests/documents.mjs) and [sharing](../../tests/sharing.mjs) checks before loading its indexing policy or walking files. Both product-specific Node suites run alongside it. Publication, replacement isolation and cross-profile controls stay in the full run.
4. **Separate browser projects in one configuration.** The `product` project owns the journey and the [site's page checks](../../tests/site.spec.ts). The `template` project owns the [remaining profiles](../../tests/replacements.spec.ts) and cross-site checks. Both use the same page registration function. Both need the site servers. Only the template needs replacement servers. Fail on occupied ports and isolate test recipients.
5. **Preserve the visitor's conditions.** Check both modes for layout, keyboard access, reduced motion, resource requests, policy errors and axe violations. Exercise the primary action against each mode's intended destination. Keep JavaScript disabled locally for fallback journeys. Exercise enhanced behavior separately. Use intercepted destinations and synthetic data even for production-mode tests.

The full run builds the matrix once and reuses those files for browser and delivery checks. It does not call `check:site` or repeat the quick suites. A focused rerun on existing artifacts is useful for diagnosis. Rebuild after source changes.

## Catch failures at their source

### Forms and asynchronous work

* **Type the producer.** Export the existing message type from [form enhancement](../../src/platform/forms/enhance.ts). Check the [localized object](../../tests/fixtures/consultancy/site/Enquiry.astro) with `satisfies Messages` before serialization. Omit an absent optional reference. A misspelled `rateLimited` must fail in the assembled fixture. Keep runtime checks for DOM bindings and external replies. Put asynchronous work in checked TypeScript modules and keep Astro scripts small.
* **Keep the receiver removable.** Node 24 runs the [server](../../receiver/server.ts) and [operator](../../receiver/operator.ts) directly. Erasable TypeScript covers validation, transaction results, HTTP responses and operator commands without a shared runtime dependency between browser and receiver. Keep the database, wire contract and [recovery instructions](../receiver.md) in sync.
* **Keep existing Node tests in JavaScript.** [Oxlint](../../.oxlintrc.json) checks promises in test modules. Its registration exception covers the imported `node:test` function. Dropping `await` from `assert.rejects(...)` must still fail lint. The [proxy test](../../tests/first-party.test.mjs) simulates a lost reply only after confirming upstream success. A rejected fetch alone cannot prove a commit.

### Source and browser checks

| Check | Reason and boundary |
| --- | --- |
| Fail Astro checks on warnings in the root and assembled fixtures | Apply the same standard where imports and generated types resolve. Hints remain advisory. |
| Extend [import checks](../../tests/boundaries.test.mjs) to literal dynamic imports | [Measurement](../../src/platform/measurement/plausible.ts) already loads an adapter lazily. Resolve literal targets with the existing parsers and resolver. Allow the local adapter and reject a capability reaching assembly or product code. Defer computed paths, embedded client scripts and imports inside stylesheets until a real dependency needs them. |
| Use Biome rules for missing awaits, focused tests, duplicate titles and invalid Playwright callbacks | Catch lost assertions and missing cases locally. CI still rejects focused tests. Custom theme conflicts need manual review. A global stylesheet produced a false conflict in a replacement site. |
| Run axe `target-size` alongside the default rules | [Page checks](../browser.md#what-survives-a-replacement) cover narrow and desktop viewports, including nested errors. Keep manual keyboard and touch review. |

Keep the artifact check for unused executable files and the browser check for what actually loads. Avoid adding more minified string signatures to [module inspection](../../tests/modules.ts). A replacement must still distinguish an undeclared script, an unused published file and an allowed deferred import.

## Keep the toolchain small

* **Commands and editing.** [Package scripts](../../package.json) own the workflow. Keep [tool pins](../../.tool-versions) and the optional Just shortcuts. [EditorConfig](../../.editorconfig) sets line endings and indentation, preserving Caddy tabs. [Editor setup](../development/contributing.md#check-source-files) requires no vendor-specific configuration or mandatory hooks.
* **Formatting and analysis.** Biome owns JS, TS, CSS and JSON formatting, import organization, cycles and markup lint. Prettier owns Astro formatting. Oxlint owns type-aware rules. Astro checks types. Keep ordinary Knip with fixture and service roots. Both studies found false positives for build dependencies in production mode. Skip automated dependency deletion, unsafe class sorting and blanket style rules. Require a second formatting pass to leave no diff.
* **CI.** [One job](../../.github/workflows/ci.yml) retains frozen installation, pinned actions, cancellation, offline documentation checks and failure traces. It validates Caddy configuration before expensive builds and keeps real HTTP and container checks. CI and local setups install full Chromium. A shell-only CI install needs evidence from the full browser suite on a clean runner.
* **Upgrades.** Keep [Dependabot](../../.github/dependabot.yml) and align Node types with the runtime. Stay on TypeScript 6 until Astro diagnostics, generated types, editor support and compiler API consumers pass together on a newer major. Retain the current update policy. Neither study demonstrated a compatible provenance policy and release delay across frozen installs, routine updates and urgent fixes. Test those paths before adding workspace policy or a cooldown.

## Decisions to defer or decline

| Proposal | Decision and reason to revisit |
| --- | --- |
| Parallel builder, splitting CI jobs, caches, skipping repeated fixture checks | Defer. The earlier five-run median for frozen installation was two seconds. Splitting jobs would require rebuilding or transferring artifacts. Measure the current full run after separating product work. If builds still dominate, compare bounded parallelism across isolated roots with serial execution, including peak memory, cancellation and diagnostics. Keep modes sharing a root sequential. |
| A global CLS threshold, Lighthouse CI, screenshots and more browsers | Decline as defaults. The [cold-load sample](../../tests/performance.spec.ts) observes a short window. It cannot establish visit-wide CLS. Set budgets for reproducible product routes and add browser coverage for an audience or a demonstrated failure. |
| More linters, a dependency graph tool, clone quotas, another test runner or new CI scanners | Defer until a missed failure justifies their maintenance. Keep `node:test`, Cheerio, Sharp, Playwright and axe. Require an identified workflow or delivery gap before adding zizmor or another Docker check. |
| Replace the dialog close button with a form | Decline. Both document and browser checks count forms as declared submissions. Changing their semantics to remove a small listener adds work to every adopter. Keep the [link fallback and keyboard behavior](../dialog.md). |
| Replace HTTP policy, local fonts, localized paths or product content with global defaults | Decline. The host owns headers, products own typography and translated URLs, and [collections](../content/authoring.md) already serve sites that need them. Keep plain pages simple. |

## How to accept the change

First prove that missing selected output fails. Start with only the site built, change one byte in the emitted download and rerun the journey against those files. It must fail on the byte comparison and pass after a clean rebuild. Compare the full scenario inventory before and after the split, including publication, privacy, performance and delivery. Match by behavior, profile and mode. Investigate every omission or duplicate.

Repeat the [adoption trials](../roadmap.md#visitor-trials) from empty `.checks/` directories. Break either of two booking links with a valid wrong URL and repair it. In a separate copy, reject an enquiry, correct it and drop a reply after commit. Verify retained input, one stored enquiry on keyed replay and no false conversion. Keep the text control script-free.

Compare time to the first verified visitor action on the same brief and machine. Record edits outside product files, required infrastructure and misleading passes. Success means both copies can verify their actions without building unrelated sites or editing shared checks, while the full template run still detects the deliberate faults. Live delivery and conversion remain separate product decisions.
