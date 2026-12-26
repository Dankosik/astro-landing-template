# Consent, events and campaign fields

The sample ships none of these features. A product can use either capability with the same controls. The consultancy uses two independent choices. Analytics counts an enquiry link click and a newly acknowledged submission. Marketing adds a short-lived campaign to an enquiry. Neither is required to navigate or submit.

## Wire a product

1. Put [product-owned controls](../tests/fixtures/options/Consent.astro) outside the enquiry form on every participating page. Label the purposes you actually offer, translate the copy and let visitors revisit and withdraw either permission. The example uses native checkboxes and two buttons. It reveals them only when the local script works.
2. Subscribe with `observeConsent` and initialize once with `startConsent()` in the controls. Its return value saves both booleans. [Decisions](../src/platform/consent/decisions.ts) start denied, refresh on history restoration and remain denied without working controls or valid storage. The only preference is `sessionStorage.consent`. Keep the same origin throughout and avoid opening new tabs with an opener, which can [copy session storage](https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage).
3. Use one [product module](../tests/fixtures/options/permissions.ts) across the journey. Give both features the exact production origin, including scheme and any port. Leave it empty for preview. The fixture uses `PUBLIC_ORIGIN` for its loopback server. A deployed site should derive the value from the approved production build configuration. Never use the visiting browser's origin as the allowlist.
4. On the [enabled form only](../tests/fixtures/options/Submission.astro), pass the callbacks you need to `enhanceForm(form, messages, { submit, extraFields, onAccepted })`. Keep the ordinary action and named base fields. Apply [delivery restrictions](delivery.md) and `Referrer-Policy: no-referrer` throughout the journey, including native submissions. Review whether your host or logs retain campaign queries.

## Count two events

Call `measure({ origin, domain, page, locale, cta })` with fixed, public product identifiers. Use the site domain registered with Plausible and stable page keys such as `home` or `contact`. Never derive identifiers from form values, URLs or visitor input. Bind `track('CTA Click')` to the intended link and `onAccepted: () => track('Lead Accepted')` to the enhancement. It skips replays, rejections and uncertain results. Native navigation provides no client acknowledgement.

After an analytics grant the [loader](../src/platform/measurement/plausible.ts) imports a local [Events API adapter](../src/platform/measurement/plausible-event.ts). It drops earlier events, including clicks while loading. Each event makes one best-effort JSON POST to the same-origin `/api/event`. The [Plausible contract](https://plausible.io/docs/events-api) needs a URL. Here it is constructed from the configured domain and page key. The only properties are page, locale and, for clicks, CTA. Requests omit credentials and referrers and reject redirects. There is no vendor script, identifier store, retry or dependency on a collector response. Withdrawing aborts active requests and invalidates pending activation. It cannot retract transmitted data.

Enable the matching production host, script paths, exact `EVENT_ACTION` and trusted `EVENT_UPSTREAM` together. Keep the upstream isolated during tests. A real integration needs provider configuration, custom goals, TLS and review of forwarded headers, including user agent and client IP. The local stand-in verifies payloads. Even a provider HTTP 202 can accompany a dropped event. Review audience, consent, data handling and retention before seeking authorization for live delivery.

## Attach a campaign

Call [attribution](../src/platform/attribution/campaign.ts) once on entry and every participating page. Configure `recipient` as an independently approved absolute form action. Set `fields` to the accepted names and literal values. The example accepts `/?utm_source=newsletter&utm_medium=email&utm_campaign=spring` and a second campaign named `summer`. It requires every approved key exactly once after URL decoding. Unknown keys are ignored. Missing, repeated or unapproved values and queries over 2,048 characters including the leading question mark disqualify the set. Keep the receiver's validation aligned.

The first marketing grant on a fresh navigation can capture the current query. Denied visits are never queued. Mode `page` keeps values in memory until expiry or navigation. Mode `tab` keeps the first valid set and its deadline in `sessionStorage.campaign`, without extending the deadline on reload or replacing it on a later campaign. History traversal and reload never recapture old URLs. Storage failures leave the base form usable.

Set `lifetimeMs` in milliseconds. The tab example uses 30 minutes. The page-only example exercises a 30-day deadline that exceeds a single browser timer. Each timer checks the original deadline and schedules another check if needed. Submission checks expiry again because inactive pages can suspend timers.

For `tab` mode, keep the [consent controls](../tests/fixtures/options/Consent.astro) able to call [`clearTabCampaign()`](../src/platform/attribution/tab.ts) whenever marketing is off on the approved origin. The attribution script can fail to load independently. Test withdrawal on a page where that script is blocked, then grant marketing again and submit from a clean URL. The old campaign must stay absent from storage and the POST.

The returned `extraFields(action)` rechecks marketing consent, expiry, allowed values and the exact destination at submission. It changes no links or HTML fields. A native POST or an unavailable enhancement sends the base controls alone. Keep attribution separate from the visitor's controls. The [first-party receiver](receiver.md#outcomes-and-retries) can recover an uncertain submission after withdrawal or expiry without resending the old campaign. Withdrawal stops future forwarding. It does not erase previously accepted records.

## Verify and remove

Run `node --test tests/privacy.test.mjs` for the HTTP contract and field selection. Run `pnpm check` then `pnpm test:browser` for build and browser coverage. Compare the consultancy without options with the analytics, campaign, local and integrated builds. Inspect loaded modules, requests, bodies, headers and storage before consent, after each grant, after withdrawal, after expiry and on a different host.

* Remove measurement by dropping the loader, click handler and acceptance callback. Unset the event route and upstream. Keep marketing and the form if needed.
* Remove attribution by dropping the campaign initializer and `extraFields`. Remove campaign fields from the receiver's approved schema when old clients have retired. Keep the base form.
* Remove the controls, script imports and related host permissions when no purpose remains. Rebuild and restore the matching policy together. Existing tabs may retain old documents and session data. Disable collection at the recipient if it must stop immediately.
