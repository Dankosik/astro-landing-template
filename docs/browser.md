# Browser checks

Follow [local setup](development/contributing.md#set-up-a-clean-copy), then run `pnpm check:site` to rebuild and exercise the current site. The `product` project starts Caddy on loopback ports 4391 (preview) and 4392 (production). To [rerun on existing files](development/contributing.md#choose-the-smallest-meaningful-check), use `pnpm test:browser --project=product`. Select [the journey](../tests/product.spec.ts) or [the page suite](../tests/site.spec.ts) by appending its spec path.

For all [products](../tests/products.ts), run `pnpm check` then `pnpm test:browser`. The `template` project also needs the site hosts. It adds ports 4393–4403 and 4430–4441 for replacement sites and a second copy of the form production build without a configured host. Keep these ports free and run one Playwright invocation at a time. The [delivery checks](delivery.md) exercise HTTP headers separately.

The automated target is the Chromium bundled with the locked Playwright version. The examples require native links, keyboard access and a download. Their automated checks use Chromium's layout shift and largest contentful paint observations. No product brief establishes a wider browser matrix. Choose additional engines and devices from the adopting site's audience. Physical iOS, Android, Firefox, Safari, assistive technology and real browser zoom remain unverified.

## What survives a replacement

* [Shared checks](../tests/pages.ts) discover HTML from each selected build after [requiring the home page, 404 and declared routes](../tests/output.ts). They check image decoding, horizontal overflow, the visible skip-link outline and keyboard focus transfer to the main landmark at widths 320, 390, 768 and 1440. At 320 they repeat the overflow check with 200% root text. At 320 and 768 they request reduced motion and check for running animations after loading. The other widths keep normal motion.
* Listeners installed before navigation report uncaught exceptions, failed requests, HTTP errors, console errors and content policy violations. Only the expected error document and its 404 console diagnostic are exempt. A [template control](../tests/replacements.spec.ts) deliberately triggers an image policy block, a missing image and an exception.
* Axe runs its default rules plus `target-size` at 320 × 720 and 1280 × 720 in both modes. It checks ordinary pages and the nested 404 response after fonts are ready. Check real touch, focus and keyboard behavior separately.
* Keep the actual action in the product tests. With JavaScript disabled, the [text example](../tests/text.spec.ts) follows both booking links by keyboard and also tests pointer activation on a narrow screen. Playwright fulfills the reserved destination locally. This proves navigation only.

### Declare exceptional behavior

Ordinary pages need no test entry. For a native POST, add `form: { ...contact, enhanced: false }` to the `site` entry in [tests/products.ts](../tests/products.ts). Use the [local actions](building-a-landing.md#add-one-managed-form) and omit the enhancement script. For a managed form with the local module, use `form: contact`. Override `path` for another directory, `entry` if a file other than `src/pages/contact.astro` owns the script, and `additionalPaths` for translations that post to the same destination. For a [dialog](dialog.md#declare-the-pages), declare its routes and the component that owns the script.

For a product-specific local script, declare the source files expected on that route. For example, a guide might import a units helper on load and a plot on demand. Add this field to the product in the test settings.

```ts
scripts: {
  '/guide/': {
    entries: ['src/pages/guide.astro'],
    sources: ['src/site/units.ts'],
    lazy: ['src/site/plot.ts'],
  },
},
```

Use the file containing the processed script as its entry. Omit unused lists. Include transitive sources that contribute code in each phase. A module shared with the initial load belongs in `sources`. The test host grants local scripts on the declared directory and its explicit index. Configure [delivery](delivery.md#enable-a-managed-form) separately. Remove the declaration and host permission when retiring the script.

The [check build](../tests/astro.check.ts) records entry files, contributing sources and byte digests beside each output directory, for example `.checks/production.modules.json`. The [artifact checks](../tests/documents.mjs) verify the files, follow static and lazy imports and reject unreferenced JavaScript. Chromium verifies the actual responses against that same build before interaction. A native POST should load zero JavaScript on its own, even though the [reference host](delivery.md#enable-a-managed-form) grants more permission. Exercise the behavior itself, including activation and withdrawal, in the product journey.

Keep product-specific assertions in [product.test.mjs](../tests/product.test.mjs) and [product-sharing.test.mjs](../tests/product-sharing.test.mjs) so `pnpm check:site` runs them. Import `products` and `modes` from `./products.ts`, select the site, then compare its source under `product.source` with each build under `${product.root}/${mode}`. The [shared site checks](../tests/site.test.mjs) run independently.

## Review the visitor journey

Keep the shared checks above. Use the local build, synthetic data and intercepted destinations or loopback receivers for this product review.

1. **Capture a first impression.** Show the phone-sized page to someone unfamiliar with the brief. Before giving hints or showing expected results, ask “Who is this for? What does it promise? What on the page supports that claim? What do you expect to happen next?” Save their words, then compare them with the brief. Keep these judgments separate from browser results.
2. **Find layout changes.** Resize slowly and inspect the product’s CSS for media and container queries. Note where labels wrap, columns stack or actions move. Check just below, at and just above each transition. Repeat with realistic long labels and enlarged text.
3. **Try every placement.** Scroll both ways, especially past sticky controls if present. Tab forward and back. Check that the focus ring and label stay visible. Activate by keyboard, then separately by pointer. Repeat with scripts disabled where a native fallback is promised.
4. **Follow the outcome.** Preserve the Network log from load through activation. Check destinations, requests and responses for surprises. Force a failure such as a local refusal, follow the recovery instructions and verify the retry. A click alone proves neither acceptance nor a conversion rate.

Record the route, preview or production build, viewport, browser, emulation or physical device, text size, script state, action label and placement, input, expected result and actual destination or error. Report missing coverage. Even with zero horizontal overflow, record what covered the control, at which scroll position and which input failed. Save a screenshot and retest after removing the obstruction.

## Optional capabilities

The [builder](../tests/build.ts) makes isolated copies under `.checks/`. The original site, text and media builds have no executable scripts. The original managed form sends only `email` and `message`. The table lists the additional products and the focused suites to run after `pnpm check`.

| Profile | What to compare | Browser suite |
| --- | --- | --- |
| `dialog` | Two presentations, ordinary detail links and a script-free FAQ | [Dialog](../tests/dialog.spec.ts) |
| `consultancy` | English and German pages with a managed form and no tracking or dialog | [Localization](../tests/localization.spec.ts) |
| `campaign`, `local` | Marketing grant, first touch or page-only fields, no analytics adapter | [Privacy](../tests/privacy.spec.ts) |
| `analytics` | Clicks and fresh acceptances, no campaign code | [Privacy](../tests/privacy.spec.ts) |
| `integrated` | Both permissions, dialog, translated URLs and durable production acceptance | [Combined journey](../tests/integrated.spec.ts) and [shared checks](../tests/replacements.spec.ts) |

The last four profiles overlay [product consent and submission code](../tests/fixtures/options/) on the [consultancy](../tests/fixtures/consultancy/). The integrated profile also supplies a [localized dialog](../tests/fixtures/integrated/Details.astro). Its preview posts to a managed sandbox. Production posts through Caddy to a disposable SQLite process. Ports 4420–4429 are reserved for managed stand-ins, 4470–4471 for the collectors and 4480 for the service. Run the suites together in one Playwright invocation so each owns its listeners.

The two [content examples](content/authoring.md) use the static policy. The [journal journey](../tests/editorial.spec.ts) follows archive pages, authors, topics and heading links. The [studio journey](../tests/portfolio.spec.ts) follows a service to a project and back. Both use the keyboard with scripts disabled.

The [artifact checks](../tests/documents.mjs) inspect each selected profile for unexpected executable code, external resources, broken links and discovery mismatches. The combined journey checks the saved fields directly in SQLite, interrupts a reply after commit, repeats a counted key and compares the events received by a separate HTTP server. The remaining [persistence tests](../tests/first-party.test.mjs) run without a browser.

## Managed form journey

After `pnpm check`, run `pnpm test:browser tests/forms.spec.ts`. Each scenario starts fresh [receivers](../tests/receiver.ts) as needed on ports 4410 (preview) and 4411 (production stand-in). No account or credentials are used. The counts below are POSTs observed and records accepted by that test receiver.

| Reply | JavaScript off | Module blocked | Module running | POSTs / accepted per run |
| --- | --- | --- | --- | --- |
| Acknowledgement | Thank-you page | Thank-you page | Confirmation, fields cleared | 1 / 1 |
| Field refusal | Correction page, Back | Correction page, Back | Email error and focus, input retained | 1 / 0 |
| Unrelated 200 HTML | Maintenance page | Maintenance page | Uncertain, input retained | 1 / 0 |
| Connection dropped after acceptance | Navigation failed | Navigation failed | Uncertain, input retained | 1 / 1 |

These are local Chromium observations on fresh connections. A [reused connection can produce a duplicate](commercial-interactions.md#formcarry-contract). With JavaScript off or blocked the browser and receiver control navigation. The form explains how to recover before visitors leave the site. No return URL counts as confirmation.

The same suite submits from preview and checks that the protected receiver sees zero POSTs. It deliberately changes the preview action, serves production on an alternate hostname and omits the production host. Each case must produce a browser policy violation and zero deliveries. Other cases cover native constraints, rapid submissions, a stalled response body, a missing CORS header after acceptance, offline use, malformed JSON, redirects, refusal due to rate limiting, a server error and loss before acceptance.

### Test the product form

After [adding the site form](building-a-landing.md#add-one-managed-form), keep the product journey in `tests/product.spec.ts`. The `contact` profile reserves ports 4412 and 4413 for the site's preview and production stand-in. Keep tests using those ports sequential within the file. The [fixture suite](../tests/forms.spec.ts) can run alongside it.

Use the site's [server](../tests/servers.ts) for each profile. The [receiver](../tests/receiver.ts) needs the page's actual origin for CORS. Start it before navigation and close it even if an assertion fails. This example assumes the quote page's fields and confirmation text. Adapt the selectors and expected outcome to the product. If the fields change, adapt the receiver's expected body for the site while preserving the fixture's validation.

```ts
import { expect, test } from '@playwright/test';
import { startReceiver } from './receiver.ts';
import { siteServers } from './servers';

for (const { mode, origin, form } of siteServers) {
  if (!form) throw new Error('Declare the site form in tests/products.ts');
  const action = mode === 'preview' ? form.preview : form.production;
  const email = 'reader@example.invalid';
  const message = 'Synthetic enquiry';
  for (const enhanced of [false, true]) {
    test.describe(`${mode} ${enhanced ? 'enhanced' : 'native'}`, () => {
      test.use({ javaScriptEnabled: enhanced });
      test('accepts the same named fields once', async ({ page }) => {
        const receiver = await startReceiver({ origin, port: Number(new URL(action).port) });
        try {
          await page.goto(origin + form.path);
          await page.locator('#email').fill(email);
          await page.locator('#message').fill(message);
          await page.getByRole('button', { name: 'Send request' }).press('Enter');
          if (enhanced) await expect(page.getByRole('status')).toContainText('accepted your request');
          else await expect(page.getByRole('heading')).toHaveText('Submission accepted');
          expect(receiver.observed).toBe(1);
          expect(receiver.accepted).toBe(1);
          const [request] = receiver.requests;
          expect(request?.enhanced).toBe(enhanced);
          expect([...new URLSearchParams(request?.body)]).toEqual([['email', email], ['message', message]]);
        } finally {
          await receiver.close();
        }
      });
    });
  }
}
```

Also exercise navigation with scripts blocked, correction after rejection and recovery after an uncertain reply. Stop manual receivers before running `pnpm check:site`. To test coexistence with the fixture, run `pnpm check` then `pnpm test:browser tests/forms.spec.ts tests/product.spec.ts --workers=2`.

## Test a first-party product form

For a site with a managed preview and a [first-party production receiver](receiver.md#adopt-the-form), set the following fields on `site` in [tests/products.ts](../tests/products.ts). This example uses `src/pages/contact.astro` for the page and its script. Reserve a separate free loopback port for the service.

```ts
form: { ...contact, production: 'http://127.0.0.1:4392/enquiries' },
receiver: 4499,
```

In the page frontmatter, read `import.meta.env.PUBLIC_ACTION` for the POST action and fail the build if it is missing. The [builder](../tests/build.ts) supplies the preview recipient on 4412 and the production host's same-origin URL. In this example only production has a configured Astro site. In the processed page script pass `{ submit: import.meta.env.SITE ? firstParty() : formcarry }` to [enhanceForm](../src/platform/forms/enhance.ts) once per form. This keeps the [first-party adapter](../src/platform/forms/first-party.ts) out of preview. Use separate [delivery settings](delivery.md#enable-optional-document-and-proxy-routes) for a real deployment.

In [the product journey](../tests/product.spec.ts), start the [preview recipient](../tests/receiver.ts) on 4412 and run `node receiver/server.ts` with `RECEIVER_PORT=4499` and `RECEIVER_DB` pointing to a fresh private database. Wait for 204 from `/readyz` on the service port. Playwright owns the Caddy hosts. Close your listeners and remove the test database after the run.

Run `pnpm check:site`. Confirm preview never writes to the protected receiver. For production, check rejection, correction and native submission separately. For a lost reply, confirm upstream acceptance before interrupting the reply. Verify retained input, no automatic retry and the original reference on an unchanged keyed retry. Confirm a single stored record for that attempt. Keep the [browser outcome and storage evidence](receiver.md#outcomes-and-retries) separate.

## Cold-load comparison

After building the fixtures, repeat the [measurements](../tests/performance.spec.ts) with one worker.

```sh
pnpm test:browser tests/performance.spec.ts --repeat-each=3 --workers=1
```

Each JSON line describes one fresh production home page at 850 CSS pixels high, 1× pixel density and no artificial network delay. The sample ends 500 ms after load, font readiness and the first largest contentful paint candidate. It records the latest candidate, individual layout shifts without recent input and completed response body bytes by Playwright resource type. A separate control inserts content after paint and requires a positive shift.

Three local runs on macOS with Chromium 161 and Caddy 2.11.9 produced the following results. Byte counts and the largest element were stable within each row. Times are ranges in milliseconds. The last column shows the largest single shift observed.

| Page | Width | HTML | CSS | JS | Fonts | Images | Largest paint | Shift |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| Site | 390 | 1607 | 3719 | 0 | 36932 | 1802 | SVG, 48–72 | 0.00038 |
| Site | 1440 | 1607 | 3719 | 0 | 36932 | 1802 | SVG, 48–64 | 0.00037 |
| Text | 390 | 805 | 2117 | 0 | 0 | 0 | Heading, 24–52 | 0 |
| Text | 1440 | 805 | 2117 | 0 | 0 | 0 | Heading, 32–40 | 0 |
| Media | 390 | 1271 | 2673 | 0 | 36932 | 8440 | WebP, 32–44 | 0 |
| Media | 1440 | 1271 | 2673 | 0 | 36932 | 27270 | WebP, 32–40 | 0.00019 |

These are local observations. Content, compression, font timing and machine load can change the results. The short window cannot establish full-visit CLS or visitor performance. Keep numerical budgets product-specific and justify them with repeated evidence.
