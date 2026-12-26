# What to build next

Read this when continuing work on the foundation. The [vision](vision.md) defines the product. The [architecture](architecture/README.md) defines the boundaries. Validate the current checkout before relying on any capability.

The [product direction](architecture/product-direction.md) explains how to choose work. The [visitor trials](#visitor-trials) tested its acceptance criteria.

## Visitor trials

On 26 December 2026 two independent copies of `6a25789` met the [local adoption criteria](architecture/product-direction.md#how-to-judge-the-result). Both kept the platform and shared checks unchanged. In Chromium, two signup links reached the same intercepted destination without scripts. The studio used a dialog and a form on separate pages. Native and enhanced submissions recovered from rejection. When the local receiver accepted a request but dropped its reply, the enhanced form kept both fields and reported uncertainty.

Earlier controls caught a duplicate ID, a wrong destination at either booking link and an undeclared dialog. Moving and then [removing the dialog](dialog.md#verify-or-remove) restored static delivery while preserving the fallback links. The text example stayed script-free throughout.

Keep the current boundaries. The builders found no missing guide step. Product CSS fixed a clipped focus ring. In a blind AI review, both demonstrations became clear after scrolling. To [check comprehension](browser.md#review-the-visitor-journey), product teams should ask a new reader to describe the audience, promise, evidence and next step on a phone and compare the answers with the brief. Human comprehension, live delivery and conversion remain unverified. The trials had no matched timing baseline.

## Current starting point

The reference site offers a downloadable print. It exercises static pages, a product-owned theme and local assets, document assembly, [sharing and discovery](sharing.md), preview isolation and a [reference HTTP server](delivery.md). The same checks exercise a [text-only replacement](replacing.md) and a [photographic study](media.md). Production deployment and real visitor metrics remain site-specific.

The [managed form fixture](../tests/fixtures/forms/pages/contact.astro) exercises a native POST, a page-local enhancement and host restrictions. [Browser checks](browser.md#managed-form-journey) use synthetic data and separate loopback receivers. Live Formcarry behavior, private account configuration and downstream delivery remain unverified.

## Independent adoption

A fresh agent replaced the sample in a clean copy of `1d36dcc` with an English service site. It changed the pages, assets, design, product tests and test configuration. The document assembly, form adapter, HTTP policy and fixture sites worked unchanged. The product and its evidence stay outside the template.

In Chromium, the FAQ worked by keyboard with scripts disabled. The home and privacy pages requested no JavaScript. In preview and production-like builds, the local receiver rejected an enquiry and accepted a corrected submission through both native and enhanced paths. When the browser could not read a reply after acceptance, the enhancement preserved the input and reported uncertainty.

The adopter reserved separate receiver ports. Following the old shortcut of sharing the fixture endpoints passed the build checks but caused two browser workers to compete for the same listener. Follow the [form adoption guide](building-a-landing.md#add-one-managed-form) to keep product and fixture submissions isolated.

## Wave 4 capabilities

The trial stayed English-only, used native disclosures and had no campaign, analytics or durable storage requirement. Those choices still describe that site. All five capabilities are now implemented and verified locally in [separate examples](browser.md#optional-capabilities). Each remains opt-in. The original print site stays static.

| Capability | Local evidence | Product decisions |
| --- | --- | --- |
| W4-01 · [Measurement and consent](privacy.md#count-two-events) | The loopback collector saw distinct Plausible click and new acceptance events. Denial and withdrawal stopped tracking. The managed control has no consent storage or collector. | Purpose, legal review, notice, event identifiers, domain and account |
| W4-02 · [Attribution](privacy.md#attach-a-campaign) | The managed receiver saw the first approved campaign without an analytics adapter. Expiry and withdrawal cleared it. The original form still sent just email and message. | Recipient, approved values, lifetime and permission |
| W4-03 · [Translated pages](localization.md) | English and German links, reciprocal metadata, translated feedback and a failed build for missing copy. Single-language pages need no catalog. | Content, URL stability, languages and indexing |
| W4-04 · [Dialogs](dialog.md) | Two presentations retained keyboard focus, dismissal and real link fallbacks. The FAQ needed no script. | Content, layout, styling and supported devices |
| W4-05 · [First-party receiver](receiver.md) | SQLite survived restart and keyed retries converged. The [managed alternative](commercial-interactions.md#formcarry-contract) runs without this service. | Storage, access, retention, recovery, abuse protection and follow-up |

In the [combined check](../tests/integrated.spec.ts) a visitor grants marketing permission on the English campaign page and analytics on the German enquiry page. Only the receiver gets the three approved campaign fields. One new acknowledgement produces one conversion. Rejection, a lost reply after commit and replay produce none. Native submissions remain durable but can duplicate on resubmission. Live services, deployment and real traffic require separate authorization and verification.

## Deferred choices

Revisit automatic sharing artwork, a custom sitemap, extra hosting targets and anti-spam infrastructure when a real adoption problem calls for them. Prefer a standard feature with a focused regression check. The roadmap grants no permission to publish, connect providers or submit real visitor data.
