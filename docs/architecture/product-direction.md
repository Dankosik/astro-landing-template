# From a product brief to a working landing page

**Proposal for the next iteration.** The [vision](../vision.md) sets the scope. The [architecture](README.md) describes the existing boundaries. The [roadmap](../roadmap.md) tracks availability. This document proposes what to improve first and what evidence would change that choice.

## What the next site should gain

Give a product team and its coding agent a clean copy and a brief. Their first review should be about whether a particular visitor understands the offer, trusts the evidence and can take the promised action on a phone. They should be able to change the design completely, choose a different destination and still rely on the same technical checks.

**Invest next in the path from the brief to a verifiable visitor outcome.** Two things currently get in the way. A broken action can pass the checks. A working example can also require the adopter to rewrite shared checks. Both problems get more expensive as the number of examples grows.

The trade-off is deliberate. A team looking for a ready-made visual theme will still have to design its pages. In return, teams can build unrelated sites without inheriting a design language, a content model, a service account or a dependency on future template releases.

## Evidence behind the priority

The baseline is `6ade61c`. [Wave 4](../roadmap.md#wave-4-capabilities) already provides optional measurement and consent, attribution, translated pages, dialogs and a first-party receiver. The examples demonstrate local behavior. The next question is how much a team must change to use one of these capabilities in its own site.

### A visitor can take the wrong path while tests pass

The [text site](../../tests/fixtures/text/pages/index.astro) has one booking link. In a disposable production build, give the brand paragraph the same `id="session.details"` as the review heading and append a link labelled “Schedule an introduction” with `href="#"`.

The [document check](../../tests/contracts.test.mjs) and all 11 selected [site](../../tests/site.spec.ts) and [booking](../../tests/text.spec.ts) browser tests passed. In Chromium with scripts off, the fragment selected the brand and the new link stayed on the page. The shared check looks for an existing target. The journey checks one named link. Each needs a different fix.

### A working example can be hard to adopt

In a disposable copy, replace the root pages, site and public files with the [dialog example](../../tests/fixtures/dialog/), retaining the robots endpoint. Build `site` and `dialog` with the original test settings. The output directories matched byte for byte within each mode. The example passed both document checks. The site failed both with one executable asset where zero were expected.

The static default correctly refused undeclared code. The [checks](../../tests/contracts.test.mjs) recognize dialogs by example name. The ordinary site can declare a form but has no corresponding way to declare a dialog in its [test settings](../../tests/products.ts). This experiment isolates that adoption cost. It does not evaluate the dialog's browser behavior.

The [earlier independent adoption](../roadmap.md#independent-adoption) used the managed form without changing the platform. Sharing test receiver ports caused a collision between workers. Keep those destinations separate and test adoption in an actual product copy.

## How a brief becomes a site

There are three places to improve the product. Only one ships code to visitors.

| Place | Responsibility | Boundary |
| --- | --- | --- |
| Authoring | A person or agent uses the [building guide](../building-a-landing.md) to settle the promise, evidence, audience and next step. | Keep decisions in the product brief. No required schema, scenario selector or tool-specific workflow. |
| Site and delivery | Product pages compose ordinary Astro, HTML, Tailwind and selected capabilities. The host applies the intended policy. A receiver owns any claim of acceptance. | Pages own composition. [Document](../../src/platform/assembly/Document.astro) accepts explicit facts. Independent capabilities know nothing about a particular site, example or assembly. |
| Verification | Shared checks inspect built files, HTTP responses and browser behavior. Product tests exercise what this site promises. People review meaning and visual quality. | Tests and examples stay outside the distribution. A passing check cannot establish comprehension, conversion lift or downstream delivery. |

### Where a new idea belongs

* **Guide** when the hard part is a decision, such as what proof a visitor needs before choosing a plan.
* **Product** when the answer varies with the offer. Keep the pricing table, prices and comparison copy together. Feed visible facts and metadata from the same product data.
* **Shared check** when a failure has the same meaning across designs. A duplicate document ID qualifies. A button's intended destination depends on the brief.
* **Platform** when a recurring assembly task or a concrete failure needs reusable behavior. Try native HTML and Astro first. A shared module needs a clear caller, an observable guarantee and a way to remove it.
* **Host or service** when the promise depends on response headers, private credentials or durable state. Identify who operates it and how to recover before relying on it.

### Start with the decision the visitor faces

Borrow one idea from AstroWind's landing scenarios. Ask what the visitor needs to know before acting and let the answer determine the structure. A site may combine several decisions.

| Example | What the product must establish | What the site can verify |
| --- | --- | --- |
| Evaluate a product or download a sample | Who benefits, a representative demonstration, limitations and usage rights | The demonstration is accessible or the intended file arrives intact. |
| Continue to booking, signup or checkout | What happens at the next destination, who operates it and any commitment | Every promised entry point reaches the intended handoff. The destination owns completion. |
| Request a quote or join a waitlist | Why data is needed, who will respond, confirmed timing if known and how to follow up | The intended receiver acknowledges the request, rejects it or leaves the outcome uncertain. Joining a list grants no access by itself. |
| Buy or subscribe | Price, currency, recurrence, cancellation or return terms and the source of each claim | Displayed terms agree with the selected offer. Only an authoritative transaction result can establish a sale. |

If evidence is missing, omit the claim or flag it for the owner. Never invent testimonials, figures, deadlines or guarantees. If the destination is missing, demonstrate the flow against a harmless local stand-in and record the release blocker. Keep the next step visible near the action.

### Follow one promise through the implementation

Suppose a studio offers an introductory call. The header says “Book a call” and the closing section says “Choose a time”. A secondary link explains the session.

1. **Product.** Confirm the scheduling destination once. Use that value for both booking links. Give the explanation its own distinct target. The product chooses the composition, labels, breakpoints and whether to repeat the offer.
2. **Foundation.** Keep native anchors and a static document. Check unique IDs per document and resolvable local targets, including cross-page fragments. Preserve valid encoded fragments, named anchors and intentional navigation to the top. An empty fragment alone cannot identify a commercial failure.
3. **Product tests.** Identify both placements by accessible role and context. Assert their presence and follow each independently against the agreed destination intercepted locally. Change just the last link to `#`, then to a valid wrong destination. Each change must fail with the offending placement. Do not infer intent from wording, CSS or URL equality across the site.
4. **Review.** Try keyboard and pointer input around the actual navigation breakpoint with long copy and any sticky element visible. A page can fit the viewport while a button is covered. Ask a reader what they expect after activation, then compare that with the actual handoff.

If the studio instead collects an enquiry, the promise changes. Use the [form contract](../commercial-interactions.md), test rejection and correction, and preserve input on an uncertain enhanced response. Explain recovery before native submission. A click, a redirect and a lost reply each fall short of confirmed acceptance. Measurement must respect the same distinction.

### Make optional behavior portable

Start with the [dialog](../dialog.md) because it isolates one permission without a receiver. Keep the product's expected routes beside its [test setup](../../tests/products.ts). Let the shared checks and [local host setup](../../playwright.config.ts) consume those expectations. Keep the deployed host policy explicit and verify the actual response independently. Deriving permissions from whatever the build emits would approve accidental scripts.

For example, enable the dialog on a product's `/visit/` page. Serve the fallback at `/notes/#visit`. Check the directory URL and its explicit index, keyboard dismissal and focus return, the fallback with the module blocked, and an unrelated page that still forbids scripts. Move the page, then remove the enhancement. The old permission must disappear and the link must still work.

Extend only the existing test inputs needed by that example. Keep fixture-specific assertions about copy, German routes or provider payloads with their respective examples. Avoid a runtime feature registry or one configuration that generates both the site and its expected results.

| Optional behavior | Reason to select it | Evidence to keep when adopting or removing it |
| --- | --- | --- |
| Translated routes | A content owner supplies equivalent pages and localized recovery text. | Native language links, reciprocal discovery and stable remaining URLs. A single-language site needs no catalog. |
| Measurement and consent | An owner names a decision, provider, event fields and permission rules. | Denial and withdrawal stop collection. A click stays distinct from a new acceptance. Removal leaves no collector traffic. |
| Attribution | A recipient needs approved campaign data for a stated purpose and lifetime. | Inspect the actual submitted fields, expiry and withdrawal. Attribution must work independently of measurement. |
| First-party receiver | Recovery or duplicate handling requires a guarantee the managed path cannot provide. | Exercise a lost reply, replay and restart under the promised contract. Assign storage and recovery ownership. Retiring the route must preserve access to existing records. |

Keep preview isolated from real submissions and reporting. Treat every shipped byte as public. A static copy requires no optional credentials, services, client scripts or third-party requests.

## What to build in what order

The [implementation plan](../tasks/visitor-journeys/README.md) breaks these decisions into individual tasks, dependencies, parallel waves and acceptance checks.

Begin with A1 and A2 because they catch visitor failures. B can proceed independently. Use C to prove that an optional interaction transfers to a new product. Use the evidence from D to choose the next investment.

| Work | Scope and dependency | Acceptance and stopping point |
| --- | --- | --- |
| **A1 · Unambiguous navigation** | Extend the [built document checks](../../tests/contracts.test.mjs) across preview and production. | The duplicate-ID example fails with file and ID, even without an incoming link. Valid fragments still pass. Reusing an ID on another page is fine. |
| **A2 · Repeated actions** | Extend the text example and its journey. Independent of A1. Show adopters which assertions to replace in the [replacement guide](../replacing.md). | The two differently labelled links work without scripts on narrow and wide layouts. Breaking either one independently fails the test. A legitimate secondary link remains valid. No external booking occurs. |
| **B · Brief and review** | Add the decision examples and a worked handoff to the building guide. Route authoring, adding a page, media, actions, verification and release through existing docs from [AGENTS.md](../../AGENTS.md). | A new reader can locate the relevant source, name each unresolved fact, choose a fallback and identify what requires authorization. Keep one owner for each instruction. |
| **C · Adopt and remove a dialog** | Reproduce the mismatch above. Trace test inputs through artifact checks, host policy and browser checks. | After moving the dialog to a new route, the adopter updates only product expectations and host settings to verify it. Undeclared code still fails. Removing the dialog restores the static control. Stop before generalizing to other features. |
| **D · Independent adoption** | After A and B, give fresh copies to builders with contrasting briefs. Include the optional path once C is available. | Record what they had to change, what failed and what a reviewer could verify. Promote only demonstrated recurring work or a concrete failure. A successful trial may justify no further code. |

### How to judge the result

Use a software trial with repeated outbound links and a photographic studio with a local portfolio and enquiry. Keep the text-only site as a zero-script control. Give the builders the facts, assets and constraints without prescribing sections. Keep the resulting sites outside the template.

Compare against the starting revision on the same brief where practical. Record time to a working primary action, shared files edited, missing instructions, unsupported claims, broken paths and unnecessary requests. Record the revision and environment. Differences between builders alone cannot establish a speedup.

Have a reviewer unfamiliar with the brief identify the audience, promise, evidence and next step on a phone-sized screen. Check whether each design reflects its own material. Follow the action, force a failure where applicable and inspect the network. Separate browser observations from human judgments and unresolved live checks.

If the builder misses an instruction, improve its entry point. If a valid site forces edits to shared tests, repair that boundary. If the site works but the promise is unclear, revise the brief or content. Add a reusable capability only when the missing behavior survives those simpler fixes.

The iteration succeeds when both copies exercise their promised actions without editing the platform or shared checks, the deliberate faults fail for the right reasons, and the static control stays independent. Report any gaps alongside the result. Live provider verification and publication remain separate, explicitly authorized work.

## Decisions to leave out of the first iteration

| Proposal | Recommendation and reason to reconsider |
| --- | --- |
| Agent skills, `CLAUDE.md`, editor settings | Start with the existing entry point. Add a thin pointer if a real tool misses it. Duplicate instructions drift. |
| Markdown for policies and guides | A product-owned layout is a useful next experiment when editing prose becomes repetitive. Preserve routes, metadata, indexing, type and unused-file checks, and zero client code. A publishing workflow would justify reconsidering collections, MDX or RSS. |
| JSON-LD arrays, text direction, sitemap head link | Reuse visible product facts in [structured data](../sharing.md). The object prop can already carry an `@graph`. Widen it for a demonstrated caller. Add `dir` with a reviewed RTL page and mixed-direction checks. [Robots](../../src/pages/robots.txt.ts) already advertises the production sitemap. Require a consumer for a second declaration and keep preview silent. |
| Icons, responsive image defaults, generated sharing art | Start with local assets and [measured layouts](../media.md). Compare output bytes, selected crops and actual rendering before adding global CSS, an icon dependency or an image pipeline. |
| Video, galleries, tabs and sticky controls | Start in the product with an accessible link, poster or readable content. Verify fallback, focus, layout and network before extraction. No provider request before authorized activation. |
| New host profiles, analytics tooling and optimization packages | Require a named deployment, reporting need or measured bottleneck. Retain the [delivery guarantees](../delivery.md), including preview, errors and recovery. |

Keep a section catalog, global theme configuration, client router, automatic prefetching, CMS and mandatory backend outside the foundation. They constrain every copy or add a new operational owner. Reconsider that boundary only if the intended product itself changes.
