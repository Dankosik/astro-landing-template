# What to build next

Read this when continuing work on the foundation. The [vision](vision.md) defines the product. The [architecture](architecture/README.md) defines the boundaries. Validate the current checkout before relying on any capability.

## Current starting point

The reference site offers a downloadable print. It exercises static pages, a product-owned theme and local assets, document assembly, [sharing and discovery](sharing.md), preview isolation and a [reference HTTP server](delivery.md). The same checks exercise a [text-only replacement](replacing.md) and a [photographic study](media.md). Production deployment and real visitor metrics remain site-specific.

## Next useful experiment

Select one managed form receiver and define how a visitor can distinguish acceptance, rejection and an uncertain result. Test an isolated native submission first. Keep the existing form-free sites as controls for scripts, network traffic and delivery policy. After the form journey works, try a separate commercial brief in a fresh copy. Record repeated work before adding shared behavior.

## Planned capabilities

1. **Managed forms.** Start with one documented receiver and a local test endpoint. Verify the native and enhanced journeys, isolation of preview, accessible errors, a lost response and the real content policy. Follow [commercial interactions](commercial-interactions.md).
2. **Optional measurement and translations.** Introduce each through a concrete site. Prove that a site without it carries no corresponding client behavior. For translated pages, verify reciprocal links even when slugs differ. Keep product wording and consent decisions outside the platform.
3. **Optional first-party receiver.** Add only for a product that needs private credentials, control over delivery or durable acceptance. Decide the failure and recovery contract before choosing runtime, persistence or retries. Keep static hosting viable independently.

## Deferred choices

Revisit automatic sharing artwork, a custom sitemap, extra hosting targets and anti-spam infrastructure when a real adoption problem calls for them. Prefer a standard feature with a focused regression check. The roadmap grants no permission to publish, connect providers or submit real visitor data.
