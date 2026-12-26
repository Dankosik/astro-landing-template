# What to build next

Read this when continuing work on the foundation. The [vision](vision.md) defines the product. The [architecture](architecture/README.md) defines the boundaries. Validate the current checkout before relying on any capability.

## Current starting point

The reference site offers a downloadable print. It exercises static pages, a product-owned theme and local assets, document assembly, [sharing and discovery](sharing.md), preview isolation and a [reference HTTP server](delivery.md). The same checks exercise a [text-only replacement](replacing.md) and a [photographic study](media.md). Production deployment and real visitor metrics remain site-specific.

The [managed form fixture](../tests/fixtures/forms/pages/contact.astro) exercises a native POST, a page-local enhancement and host restrictions. [Browser checks](browser.md#managed-form-journey) use synthetic data and separate loopback receivers. Live Formcarry behavior, private account configuration and downstream delivery remain unverified.

## Independent adoption

A fresh agent replaced the sample in a clean copy of `1d36dcc` with an English service site. It changed the pages, assets, design, product tests and test configuration. The document assembly, form adapter, HTTP policy and fixture sites worked unchanged. The product and its evidence stay outside the template.

In Chromium, the FAQ worked by keyboard with scripts disabled. The home and privacy pages requested no JavaScript. In preview and production-like builds, the local receiver rejected an enquiry and accepted a corrected submission through both native and enhanced paths. When the browser could not read a reply after acceptance, the enhancement preserved the input and reported uncertainty.

The adopter reserved separate receiver ports. Following the old shortcut of sharing the fixture endpoints passed the build checks but caused two browser workers to compete for the same listener. Follow the [form adoption guide](building-a-landing.md#add-one-managed-form) to keep product and fixture submissions isolated.

## Wave 4 decisions

All five options are deferred. Reopen an option when its owner can supply the missing evidence and contract.

| Candidate | Evidence from the trial | Who decides and what would justify enabling it |
| --- | --- | --- |
| W4-01 · Measurement and consent | The enquiry needed a visible outcome. No reporting purpose or provider was selected. | Product and privacy owners must name the audience, purpose, provider, event fields and consent lifecycle. Count a confirmed acceptance separately from a click or delivery. |
| W4-02 · Attribution | No campaign or recipient needed source data. The form sent only the approved enquiry fields. | Marketing and privacy owners must identify the campaign decision, recipient, permitted fields and lifetime. Agree on permission, expiry and withdrawal before carrying data across pages. |
| W4-03 · Translated pages | One English journey covered the brief. | The content owner must supply real translations, required page pairs, slugs and a fallback policy. Verify reciprocal discovery and native navigation before publishing. |
| W4-04 · Native interactions | Native `details` and `summary` handled the FAQ with keyboard and pointer input. | The product UI owner should supply a reproducible browser, device or accessibility failure and the expected focus and fallback behavior before adding shared code. |
| W4-05 · First-party receiver | The demo used an operator check after an unclear reply. The brief required no private credentials or recoverable record. [Duplicate submissions remain possible](commercial-interactions.md#formcarry-contract). | Product and operations owners must identify a guarantee the managed path cannot meet and agree on acceptance, persistence, duplicate handling, retention and recovery after a lost reply. |

## Deferred choices

Revisit automatic sharing artwork, a custom sitemap, extra hosting targets and anti-spam infrastructure when a real adoption problem calls for them. Prefer a standard feature with a focused regression check. The roadmap grants no permission to publish, connect providers or submit real visitor data.
