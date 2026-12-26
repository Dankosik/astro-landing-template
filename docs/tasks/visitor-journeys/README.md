# Visitor journeys and independent adoption

**Proposed work after Wave 4.** Start with [the product direction](../../architecture/product-direction.md) and the [current roadmap](../../roadmap.md). The implementation baseline is `6ade61c`. Task files describe future work. Checked-off outcomes require evidence from the revision being evaluated.

**Start all five Wave 5 tasks independently.** Use the dependency column to start later work as soon as its inputs are available. Wave numbers describe the earliest planned batch. The two independent trials deliberately share one candidate revision.

| Direction | Work | Evidence that matters |
| --- | --- | --- |
| A1 and A2 | [W5-01](W5-01.md), [W5-02](W5-02.md), [W7-02](W7-02.md) | A duplicate ID and either broken booking placement fail for different reasons. |
| B | [W5-03](W5-03.md), [W5-04](W5-04.md), [W6-04](W6-04.md), [W7-02](W7-02.md) | A builder can locate the right instructions and a reviewer can test the actual promise. |
| C | [W5-05](W5-05.md), [W6-01](W6-01.md), [W6-02](W6-02.md), [W6-03](W6-03.md), [W7-01](W7-01.md) | An ordinary site can declare, move and remove a dialog while retaining static defaults. |
| D | [W8-01](W8-01.md), [W8-02](W8-02.md), [W9-01](W9-01.md) | Two distinct products and an independent review inform the next investment. |

## Wave 5. Start independent fixes

Reproduce the two visitor failures. Improve the brief and review guidance. Agree on the route input before splitting the dialog checks.

| Task | Depends on | Write scope |
| --- | --- | --- |
| [W5-01 · Reject duplicate document IDs](W5-01.md) | None | `tests/contracts.test.mjs` |
| [W5-02 · Verify both booking links](W5-02.md) | None | `tests/fixtures/text/pages/index.astro`, `tests/text.test.mjs`, `tests/text.spec.ts`, `docs/replacing.md` |
| [W5-03 · Turn a brief into a visitor decision](W5-03.md) | None | `docs/building-a-landing.md` |
| [W5-04 · Review comprehension and reachability](W5-04.md) | None | `docs/browser.md` |
| [W5-05 · Declare dialog routes for an ordinary site](W5-05.md) | None | `tests/products.ts`, `tests/servers.ts`, `playwright.config.ts` and `tests/build.ts` only if its example selection needs adjustment |

## Wave 6. Connect the checks

Apply the dialog input to three different observations. Make the authoring and review instructions discoverable.

Run the normal checks on each task's clean branch. For the temporary site, W6-01 inspects built files, W6-02 exercises delivery and W6-03 observes the browser. Each can test its own layer before the others land. Record outstanding failures in the other layers. W7-01 requires all three together.

| Task | Depends on | Write scope |
| --- | --- | --- |
| [W6-01 · Check dialog output by route](W6-01.md) | [W5-01](W5-01.md), [W5-05](W5-05.md) | `tests/contracts.test.mjs` |
| [W6-02 · Verify dialog permissions over HTTP](W6-02.md) | [W5-05](W5-05.md) | `tests/delivery.test.mjs` and `docs/delivery.md` |
| [W6-03 · Check dialog behavior and script loading](W6-03.md) | [W5-05](W5-05.md) | `tests/site.spec.ts`, `tests/performance.spec.ts`, `tests/dialog.spec.ts` |
| [W6-04 · Route contributors to the right instructions](W6-04.md) | [W5-02](W5-02.md), [W5-03](W5-03.md), [W5-04](W5-04.md) | `AGENTS.md` |

## Wave 7. Verify adoption and regression controls

Collect the moved and removed dialog results and a separate fault report. Resolve failed controls before trying new briefs.

| Task | Depends on | Write scope |
| --- | --- | --- |
| [W7-01 · Adopt, move and remove a dialog](W7-01.md) | [W6-01](W6-01.md), [W6-02](W6-02.md), [W6-03](W6-03.md) | `docs/dialog.md` and an isolated product copy |
| [W7-02 · Recheck visitor failures on the combined revision](W7-02.md) | [W6-01](W6-01.md), [W6-03](W6-03.md), [W6-04](W6-04.md) | Disposable builds and a verification report outside the template |

## Wave 8. Run independent product trials

Use two clean copies of one candidate. Keep both designs and all product evidence outside the template.

| Task | Depends on | Write scope |
| --- | --- | --- |
| [W8-01 · Build an independent software trial site](W8-01.md) | [W7-01](W7-01.md), [W7-02](W7-02.md) | Separate software product copy and its evidence outside the template |
| [W8-02 · Build an independent photographic studio site](W8-02.md) | [W7-01](W7-01.md), [W7-02](W7-02.md) | Separate studio product copy and its evidence outside the template |

## Wave 9. Decide what comes next

Compare the two experiences and record only the follow-ups supported by the evidence.

| Task | Depends on | Write scope |
| --- | --- | --- |
| [W9-01 · Review both sites and decide what to improve next](W9-01.md) | [W8-01](W8-01.md), [W8-02](W8-02.md) | `docs/roadmap.md` and private review notes outside the template |

## Working agreement

* One writer per task in a separate worktree or disposable copy. Start from the current upstream base with the required predecessor changes integrated. Record the revision and check for drift. Verify each predecessor's output before relying on it. For W9-01 the required outputs are the two trial reports, including any documented blockers.
* Use the listed write scope to avoid conflicts. In particular W5-01 hands `tests/contracts.test.mjs` to W6-01. W5-05 owns route inputs and local Playwright host setup. Wave 6 consumers report missing inputs to that owner before altering the interface.
* Work can proceed concurrently. On a shared machine, sequence runs that bind the same ports. Separate worktrees still share native Caddy port 4491 and the [Playwright servers](../../../tests/servers.ts). Keep site and fixture [receiver ports](../../../tests/products.ts) distinct. Never kill another worker's listener or reuse another worktree's builds.
* Follow [Contributing](../../development/contributing.md). Use `pnpm check` to refresh all profiles before browser checks after source changes. A focused fixture rebuild alone does not prepare all Playwright servers. The documentation check is `lychee --offline --include-fragments README.md AGENTS.md docs` followed by walking the edited path. Keep the existing CI requirements.
* Report the revision, owned files, observed success and failure, controls, commands run and gaps. Restore disposable mutations before checking the clean state. A failed control goes back to the responsible task. Repeat affected checks on the combined revision.
* Use synthetic data, reserved destinations intercepted locally and loopback receivers. Keep previews isolated and credentials out of builds. This plan grants no authorization to publish, contact live services or send real submissions.

## Independent trials

After both Wave 7 checks, record one candidate revision. Give each builder a fresh, independent copy with the public guides and their own brief. Keep implementation notes and the other builder's work out of the handoff. Preserve the text-only fixture as the static control. The supplied names, offers and destinations are fictional trial inputs. The builders choose the content structure and visual treatment.

Start timing when the builder receives the ready copy and brief. Record the first verified primary action, environment and interruptions. If practical, compare with the same brief on the starting revision. Different briefs or different builders alone cannot establish a speedup.

Each builder keeps the site, scoped diff, test results and observations outside the template. Product pages, assets, product assertions, declared settings and host choices may change. Record any need to change shared checks or platform code before attempting a workaround. Keep the failing example. Return a report even when blocked so the final review can distinguish a product problem from a template limitation.

The reviewer sees the phone-sized page before the brief or expected results. Keep human judgments separate from browser evidence. Never claim real conversions, field performance or provider delivery from local tests.

## Scope after these waves

The [deferred decisions](../../architecture/product-direction.md#decisions-to-leave-out-of-the-first-iteration) remain conditional. The existing [Wave 4 capabilities](../../roadmap.md#wave-4-capabilities) remain optional. Extend the dialog approach to another capability only after an adoption attempt identifies the need. Do not schedule new integrations or redesign the sample as part of this plan.
