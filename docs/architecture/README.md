# Architecture

Astro owns page routing, rendering and bundling. Browsers own navigation and native controls. The platform supplies small technical capabilities and a thin layer that combines them. The product owns composition and presentation.

## Dependency direction

```text
Product pages and site layout
       │                 │
       ▼                 │
Document assembly        │
       │                 │
       ▼                 ▼
Independent capabilities
       │
       ▼
Astro, web standards and maintained integrations
```

Pass product data into assembly. Shared modules never reach up to read a brand configuration, discover sections or import pages. A product can use a capability directly when its page needs different semantics. Keep provider code out of the base document.

### Checking imports

`pnpm check` runs [the dependency test](../../tests/boundaries.test.mjs). Run it alone with `node --test tests/boundaries.test.mjs`. Local dependencies of `src/platform/` must stay inside that directory. Code outside its `assembly/` subdirectory counts as an independent capability and cannot import assembly. Product files can import both layers.

The test reads static ES imports and re-exports, including types, in TypeScript, JavaScript and Astro frontmatter. It also checks `import()` calls with a string literal or a template literal without substitutions, even inside a callback. It resolves relative paths and `tsconfig.json` aliases, including CSS files imported from frontmatter. Failures report the importing file and the resolved target where the dependency crosses the boundary.

Computed import targets, CommonJS, Vite-only resolution, unresolved modules, Astro client scripts and imports inside stylesheets are outside this check. Use build and browser checks to verify which resources a page actually ships and loads.

## Decisions

### Own the source

Copy the project once. Each product owns its dependencies, fixes and deployed behavior. Port fixes with their regression checks when useful. This trades automatic upgrades for inspectable code and independent releases. There is no central SDK, cross-repository runtime or template updater.

### Make static delivery sufficient

An ordinary link, download or external destination should require only HTML, CSS and assets. Keep optional behavior local to the pages that use it. Host-specific headers, redirects and error handling belong at the HTTP boundary. [Delivery](../delivery.md) identifies which guarantees require a configured host.

### Keep one authority for each fact

Use Astro's actual routes, one explicit production origin and one indexing policy. The document and official sitemap integration consume that policy. Verify agreement from the emitted pages back to the sitemap as well as from the sitemap to the pages. Introduce translation relationships only when a site needs them.

### Measure what the visitor receives

Check generated files for structural errors. Check the HTTP response for status, cache and policy. Check the browser for layout, names, focus, network activity and successful actions. A passing build cannot establish real user performance or delivery to an external system.

Track images, fonts, HTML and CSS alongside scripts. Measure before setting budgets. A text heading may be the largest element. Prioritize a verified critical image and defer below-the-fold media. Scope Tailwind scanning to shipping sources so examples and test fixtures cannot enlarge a product stylesheet.

### Extend only at a real boundary

A server can become useful when an operation needs secrets or durable acceptance. Keep the public pages prerendered. The receiver owns the outcome and retry semantics. A static copy remains useful if that receiver is absent. See [commercial interactions](../commercial-interactions.md) for the managed form contract and its limits.
