# Publish or withdraw a record

Treat preview and production as public. Both omit the same unpublished records at the same build time. Keep confidential material out of the repository, development server and build logs.

## What the author edits

* **Journal.** Edit the frontmatter of `src/content/articles/<id>.md`, for example [marbling.md](../../tests/fixtures/editorial/content/articles/marbling.md). Set `draft: true` to hold it indefinitely. Remove that line or set it to `false` to release it on or after `published`. Even a past publication date cannot override a draft.
* **Portfolio.** Edit `src/content/projects/<id>/index.md`, for example [Cinder](../../tests/fixtures/portfolio/content/projects/cinder/index.md). Remove `draft: true` to include the project in its detail page, the gallery and every linked service. Projects need no dates.

Use quoted UTC timestamps with whole seconds, such as `published: "2099-01-01T00:00:00Z"`. Dates without a time, local times, offsets, fractional seconds and impossible dates fail validation. Optional `updated` follows the same format, must be at least `published` and never delays visibility. Correct the field in the named record, including drafts.

Build and deliver the new output for a change to take effect. A static site has no timer or protected draft viewer. Withdrawing a record takes a new deployment that replaces stale files. A rebuild alone cannot recall previous downloads or purge a host's cache.

## What the builder keeps

Copy the chosen example's `content.config.ts` and `content/` into `src/` alongside its pages and site code. Plain sites need neither. Keep [publicEntries](../../src/platform/content/publicEntries.ts) in `src/platform/content/` as long as any product or test fixture imports it.

The [journal configuration](../../tests/fixtures/editorial/content.config.ts) reads the clock once during content sync. The [portfolio configuration](../../tests/fixtures/portfolio/content.config.ts) only checks the draft flag. Astro validates the records. The helper filters the collection before entries register their assets, even on a warm build. Filtering only in a page query can leave an unpublished SVG in `dist/_astro/`.

Use the resulting collections for every view and download. A published entry needs resolvable author and topic IDs or, for a project, service and specialist IDs. Fix missing targets at the source. An optional journal recommendation names an article ID and disappears while that article is unavailable. Authors, topics, specialists and services are independent public data. A public page such as `/services/binding/` can still opt out of discovery through [indexing](../../tests/fixtures/portfolio/site/indexing.ts).

Keep record-specific images beside the Markdown and reference them with relative paths. For downloads, generate a static endpoint from the visible entries and read the matching file there. Files in `public/`, unconditional imports and references from another public page bypass this protection.

## Reproduce the boundary

In a disposable journal copy, run each command and inspect `dist/articles/marbling/` and `dist/_astro/` before the next build. The page and feather artwork should appear only on the second build.

```sh
CONTENT_BUILD_TIME=2098-12-31T23:59:59Z pnpm build
CONTENT_BUILD_TIME=2099-01-01T00:00:00Z pnpm build
CONTENT_BUILD_TIME=2098-12-31T23:59:59Z pnpm build
```

Leave `CONTENT_BUILD_TIME` unset for real releases. A future override can publish scheduled work early. The template's fixture builds pin this clock independently of the local date. Run `pnpm build:fixtures editorial portfolio` then `node --test tests/publication.test.mjs` to repeat the boundary, download and image checks on isolated copies in both modes.
