# What to build next

Read this when continuing work on the foundation. The [vision](vision.md) defines the product. The [architecture](architecture/README.md) defines the boundaries. Validate the current checkout before relying on any capability.

## Current starting point

The reference site offers a downloadable print. It exercises static pages, a product-owned theme and local assets, document assembly, [sharing and discovery](sharing.md), preview isolation and a [reference HTTP server](delivery.md). The same checks exercise a [text-only replacement](replacing.md) and a [photographic study](media.md). Production deployment and real visitor metrics remain site-specific.

## Next useful experiment

Try an unrelated commercial brief in a fresh copy using the [adoption guide](building-a-landing.md#add-one-managed-form). Record where the product has to repeat work or change shared code. Keep the existing form-free sites as controls for scripts, network traffic and delivery policy.

The [managed form fixture](../tests/fixtures/forms/pages/contact.astro) now exercises a native POST, a page-local enhancement and host restrictions. [Browser checks](browser.md#managed-form-journey) use synthetic data and separate loopback receivers. Live Formcarry behavior, private account configuration and downstream delivery remain unverified. Review the [observed duplicate risk](commercial-interactions.md#formcarry-contract) before choosing a product that requires exactly one record.

## Planned capabilities

1. **Optional measurement and translations.** Introduce each through a concrete site. Prove that a site without it carries no corresponding client behavior. For translated pages, verify reciprocal links even when slugs differ. Keep product wording and consent decisions outside the platform.
2. **Optional first-party receiver.** Add only for a product that needs private credentials, control over delivery or durable acceptance. Decide the failure and recovery contract before choosing runtime, persistence or retries. Keep static hosting viable independently.

## Deferred choices

Revisit automatic sharing artwork, a custom sitemap, extra hosting targets and anti-spam infrastructure when a real adoption problem calls for them. Prefer a standard feature with a focused regression check. The roadmap grants no permission to publish, connect providers or submit real visitor data.
