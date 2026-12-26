# Commercial interactions

**Design direction for future work.** The current site uses a direct download. It ships no receiver, tracker or consent store.

## Choose the smallest useful contract

| Visitor action | Owner of the outcome | Evidence |
| --- | --- | --- |
| Follow a link or get a file | Browser and destination | Correct destination or usable file |
| Submit to a managed form provider | Provider | Documented positive acknowledgement from the intended receiver |
| Submit to a first-party receiver | Product service | Durable record if the product promises recovery, with a way to resolve uncertainty |

A browser can observe a click. A receiver can confirm acceptance. A notification service can confirm its own delivery stage. Keep these events distinct in the interface and in analytics.

## Progressive enhancement

Start with a native POST to a receiver that supports the chosen form encoding and a useful response without JavaScript. The landing page stays prerendered. Add inline validation and pending feedback only when useful. Preserve focus and entered values after a failed or uncertain send. Make status changes accessible. Test with scripts disabled and with a blocked third-party dependency.

Authorize the destination for native form submission and separately for scripted connections if enabled. Verify cross-origin responses in a browser. An interactive challenge changes the no-script contract. Offer a usable alternative or explicitly constrain the supported flow. Never embed a shared per-visitor key in cached HTML.

## Acceptance, rejection and uncertainty

The receiving system defines a successful response. A generic successful status can be a redirected HTML error page. An interrupted connection may hide an accepted write. Show success only on positive evidence, surface field errors on rejection and communicate uncertainty without clearing the form. Never switch recipients automatically after an ambiguous result.

If retries must be safe, agree on who creates the stable identifier, which payload it binds, how long the receiver remembers it and what concurrent attempts return. A client-side double-click guard cannot supply this contract. Keep attempts within one end-to-end deadline. Test a lost reply after acceptance as well as a failure before acceptance.

Use durable storage only for an explicit durability promise. Separate acceptance from later email or CRM notifications. Define recovery, retention and ownership of personal data before enabling them.

## Privacy and attribution

Keep third-party requests, preconnects, cookies and event buffering off by default. A product chooses providers, permitted fields, purposes and consent requirements for its audience. Never forward a raw URL, referrer or form payload as analytics metadata. Page-local attribution disappears on a full navigation. Do not promise first-touch attribution across pages without an explicit design.

For opt-in features, verify network and storage before consent, after rejection, after acceptance and after withdrawal. Test the positive path with an isolated receiver. Preview must never contact production recipients or tracking systems.
