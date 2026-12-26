# Replace the sample and keep the checks

Start with the [visitor brief](building-a-landing.md). A product copy owns the pages, appearance, public files and expected visitor journey. The shared tests discover the built pages in each profile.

1. Replace `src/pages/`, `src/site/` and `public/` together. Keep the [robots endpoint](../src/pages/robots.txt.ts), a home page and a useful 404 page. Remove unused fonts, images, notices and dependencies after checking what the retained fixtures use.
2. Provide `isIndexable(pathname)` in `src/site/indexing.ts`. Use it for ordinary pages and opt the error page out explicitly. [Astro configuration](../astro.config.ts) uses the same policy for the production sitemap. Preview excludes every page.
3. Use [Document](../src/platform/assembly/Document.astro) directly or wrap it in a product layout. Keep Tailwind scanning limited to shipping sources. The [text example](../tests/fixtures/text/pages/index.astro) uses system fonts, a native outbound link, a fragment and a relative file link. Its imports resolve in the isolated copy.
4. Replace `tests/product.test.mjs`, `tests/product-sharing.test.mjs` and `tests/product.spec.ts` with assertions for your own labels, destinations, discovery choices, sharing metadata and observable outcome. Keep external destinations isolated. For a booking link, verify the destination without creating a reservation.

## Verify the copy

Follow the [local setup](development/contributing.md), then run `pnpm check` and `pnpm test:browser`. Inspect the generated site and exercise the action with the keyboard on narrow and wide layouts. Review the output for old names, assets and destinations.

Keep the [shared contracts](../tests/contracts.test.mjs) and browser checks when replacing a product. They need no page list or new exceptions for a changed legal route. Plain pages use external stylesheets and ship no executable scripts. Inline JSON-LD is parsed as data.

The [fixture builder](../tests/build.mjs) writes the current site's preview and production to `.checks/preview/` and `.checks/production/`. It assembles separate Astro roots for the text, media and managed form products under `.checks/`, each with the platform, configuration and robots endpoint. Their pages, styles and public files come from `tests/fixtures/`. Keep these controls and their tests separate from the site's own assertions. Use `pnpm build` for the [distribution directory](delivery.md). Never publish `.checks/`.
