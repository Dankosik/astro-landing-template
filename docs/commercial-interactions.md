# Commercial interactions

The reference site uses a direct download. A product can opt into a [Formcarry adapter](../src/platform/forms/formcarry.ts) or operate a [first-party receiver](receiver.md). The [Formcarry stand-in](../tests/receiver.ts) exists only for tests. No live destination or tracking is enabled by default.

## Choose the smallest useful contract

| Visitor action | Owner of the outcome | Evidence |
| --- | --- | --- |
| Follow a link or get a file | Browser and destination | Correct destination or usable file |
| Submit to a managed form provider | Provider | Documented positive acknowledgement from the intended receiver |
| Submit to a first-party receiver | Product service | Durable record if the product promises recovery, with a way to resolve uncertainty |

A browser can observe a click. A receiver can confirm acceptance. A notification service can confirm its own delivery stage. Keep these events distinct in the interface and in analytics.

## Formcarry contract

Use the [public form endpoint](https://formcarry.com/docs/quickstart) from the product's dashboard, `https://formcarry.com/s/FORM_ID`. A live integration needs a configured account. Keep API keys, notification credentials and recipient settings out of the site. Review the recipient, validation rules, spam filtering, data collection and retention before enabling it.

Both paths POST UTF-8 `application/x-www-form-urlencoded` data. The example sends only `email` and `message`. Choose named controls and pass the same approved string fields to `formcarry(form.action, fields, signal)`. The adapter sends every entry in that record. Formcarry also accepts multipart and JSON. File uploads and repeated field names are outside this adapter.

* **Native navigation.** Formcarry serves a thank-you page by default and documents [error pages for refusals](https://formcarry.com/blog/spam-form-submissions/). Leave custom redirects off. The receiver owns the next page. Explain how to return, correct errors or contact the product if the outcome is unclear. Never infer acceptance from the return URL.
* **Enhanced submission.** Request [JSON with the Accept header](https://formcarry.com/docs/frameworks/javascript). The adapter omits credentials and refuses redirects. Allow the exact destination in the host's form and connection policies. The provider must allow the browser to read both success and error replies. [CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS) can hide a reply after a simple POST reaches the recipient. Enforce preview isolation at the [host](delivery.md).

The adapter checks the HTTP status, JSON media type and matching numeric `code`. It expects a string `message` and leaves visitor-facing wording to the product.

| Evidence | Outcome and next step |
| --- | --- |
| HTTP 200, `status: "success"`, no errors | Accepted. Clear the submitted fields. [Formcarry describes storage and subsequent delivery separately](https://formcarry.com/docs/how-it-works). Acceptance alone cannot confirm inbox or CRM delivery. |
| HTTP 422, `status: "error"`, [field errors](https://formcarry.com/docs/features/field-validations) with messages for submitted names | Rejected. Keep the values and identify the fields to correct. |
| HTTP 429 with the provider's [rate limit response](https://formcarry.com/blog/spam-form-submissions/) | Rejected with no field errors. Ask the visitor to wait 15 seconds. The [documented limits](https://formcarry.com/docs/quickstart) are one submission per form per IP address every 15 seconds and 50 MB per request. |
| Anything else, including HTML, malformed JSON, server errors, redirects and lost replies | Uncertain. Preserve the input. Offer a way to check with the product before risking a duplicate. |

Both [adapters](../src/platform/forms/transport.ts) return `status: 'rejected'` with a `reason` on confirmed refusal. Only `reason: 'fields'` carries field names. Use `'rate-limited'` for a confirmed rate limit and `'generic'` for a refusal without a field correction or wait instruction. Keep the receiver's wire format independent of these UI decisions.

Use one abort signal for the request and response body. The documented submission interface gives no idempotency guarantee. Never retry automatically. A rate limit cannot resolve an earlier uncertain submission.

Run `node --test tests/receiver.test.mjs` to exercise HTTP with synthetic data. The receiver counts POSTs and accepted records independently. In both lost-reply tests the server receives one POST. Only one test records an acceptance. The fixture uses 303 redirects to `/thanks` and `/error`. The cited provider documents leave the exact native validation navigation unspecified.

**Transport replay is possible.** In an additional Chromium check, we submitted on the same page after a rejection and a rate limit. The receiver accepted the POST on a reused HTTP/1.1 connection and dropped the connection before sending headers. Playwright showed one submission request, yet the receiver saw a second POST on a fresh connection and accepted both. With a fresh connection per request we saw one POST. The adapter makes one fetch attempt. A product requiring duplicate prevention needs a receiver that enforces it.

Local checks use no live systems. Before launch, obtain authorization to verify the configured account's pages, redirects under the deployed policy, error recovery, cross-origin headers, acceptance and downstream delivery.

## Progressive enhancement

Keep the native POST usable on the prerendered page. Both paths omit disabled text controls, including those in a disabled fieldset. Read-only text controls still submit their values and stay read-only after the reply. Make sure the receiver accepts the fields that remain when a visitor turns off an optional section.

Announce status changes and move focus to the first field requiring correction. Check the result after pressing Enter in a text field on a small screen. Test with scripts disabled and blocked. An interactive challenge changes the no-script contract. Offer a usable alternative or explicitly constrain the supported flow. Never embed a shared per-visitor key in cached HTML.

A pending state can prevent double clicks. If retries must be safe, agree with the receiver on who creates the stable identifier, which payload it binds, how long the receiver remembers it and what concurrent attempts return. Never switch recipients automatically after an ambiguous result.

If preparing or sending the request throws or rejects, the enhancement restores editing and reports uncertainty. It never retries automatically. An optional `onAccepted` callback runs only after a fresh confirmation. A callback failure is reported separately and leaves the confirmed result intact.

## Privacy and attribution

The [implementation guide](privacy.md) describes the two permission categories, a Plausible adapter and optional campaign fields. The [form enhancement](../src/platform/forms/enhance.ts) takes the chosen receiver adapter as `submit`. Add `extraFields` to supply approved campaign fields at submission or `onAccepted` to count only a fresh acceptance.

Keep third-party requests, preconnects, cookies and event buffering off by default. A product chooses providers, permitted fields, purposes and consent requirements for its audience. Never forward a raw URL, referrer or form payload as analytics metadata. Page-local attribution disappears on a full navigation. Do not promise first-touch attribution across pages without an explicit design.

For opt-in features, verify network and storage before consent, after rejection, after acceptance and after withdrawal. Test the positive path with an isolated receiver. Preview must never contact production recipients or tracking systems.
