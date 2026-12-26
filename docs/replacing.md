# Replace the sample and keep the checks

Start with the [visitor brief](building-a-landing.md). A product copy owns the pages, appearance, public files and expected visitor journey. The shared tests discover the built pages in each profile.

For long documents or linked records, [choose a content model](content/authoring.md). A one-page site can skip collection setup entirely.

1. Replace `src/pages/`, `src/site/` and `public/` together. Keep the [robots endpoint](../src/pages/robots.txt.ts), a home page and a useful 404 page. Remove unused fonts, images, notices and dependencies after checking what the retained fixtures use.
2. Provide `isIndexable(pathname)` in `src/site/indexing.ts`. Use it for ordinary pages and opt the error page out explicitly. [Astro configuration](../astro.config.ts) uses the same policy for the production sitemap. Preview excludes every page.
3. Use [Document](../src/platform/assembly/Document.astro) directly or wrap it in a product layout. Keep Tailwind scanning limited to shipping sources. The [text example](../tests/fixtures/text/pages/index.astro) uses system fonts and native links. Its imports resolve in the isolated copy.
4. Replace the [product assertions](../tests/product.test.mjs), [sharing assertions](../tests/product-sharing.test.mjs) and [browser journey](../tests/product.spec.ts) in place. Check your labels, destinations, discovery choices, metadata and observable outcome. Use both modes from `siteServers` in [the server list](../tests/servers.ts). Keep external destinations isolated.

## Check each place a visitor can act

Clear Hour uses one URL for “Book an introduction” near the top and “Schedule an introduction” at the end. The [HTML tests](../tests/text.test.mjs) find each label separately and compare its link with the agreed `https://booking.example/intro`. Keep your expected destination independent of the page value so a mistaken edit fails the test.

In your [browser journey](../tests/text.spec.ts), use your own accessible names and section context. Start fresh for each placement. With scripts off, reach the link by keyboard on narrow and wide layouts, check visible focus and press Enter. Also click each link on a narrow layout. Intercept the destination locally and check the exact URL and response. This proves navigation only. Leave secondary links independent. Here, the explanation targets “Your calendar review” at `#session.details` and office hours open a local text file.

## Verify the copy

Follow the [local setup](development/contributing.md#set-up-a-clean-copy), then run `pnpm check:site`. It builds just this site, checks its files and starts two Caddy hosts for Chromium. Check the action in preview and production with the keyboard on narrow and wide layouts. Review the output for old names, assets and destinations. [Report the outcome](browser.md#review-the-visitor-journey) for each placement, including anything you could only verify locally.

Keep the [shared site checks](../tests/site.test.mjs) and [browser checks](../tests/site.spec.ts) when replacing a product. They need no page list or new exceptions for a changed legal route. Plain pages use external stylesheets and ship no executable scripts. Inline JSON-LD is parsed as data. Declare [optional behavior](browser.md#declare-exceptional-behavior) on the routes that use it.

The [builder](../tests/build.ts) writes the current site's preview and production to `.checks/preview/` and `.checks/production/`. For shared changes and release verification, run the [full checks](development/contributing.md#choose-the-smallest-meaningful-check). Those also assemble separate Astro roots under `.checks/`, each with the platform, configuration and robots endpoint. Their pages, styles, public files and optional collections come from `tests/fixtures/`. Keep these controls and their tests separate from the site's own assertions. Use `pnpm build` for the [distribution directory](delivery.md). Never publish `.checks/`.
