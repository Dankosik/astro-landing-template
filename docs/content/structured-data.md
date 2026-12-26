# A studio portfolio

[Offset Studio](../../tests/fixtures/portfolio/) shows how a project can connect several services and credit people who have no web pages. This guide covers source records. See [sharing](../sharing.md) for metadata and JSON-LD.

## Where to edit

In the fixture, start in [content](../../tests/fixtures/portfolio/content/). In a site that has adopted the example, use `src/content/`. Use short lowercase IDs with hyphens. The folder or filename sets the ID, so changing a title or a name preserves links.

| Source | What changes on the site |
| --- | --- |
| [services/press/index.md](../../tests/fixtures/portfolio/content/services/press/index.md) and its local cover | A service on the home page, the detail at `/services/press/` and the service name on every linked project |
| [projects/peaks/index.md](../../tests/fixtures/portfolio/content/projects/peaks/index.md) and its images | The home gallery, `/projects/peaks/` and both the screen printing and illustration galleries |
| [specialists/ada.json](../../tests/fixtures/portfolio/content/specialists/ada.json) | A name and role on Mountain proofs and Harbour at dusk. There is no person page, profile link or sitemap entry. |

The [schema](../../tests/fixtures/portfolio/content.config.ts) requires a title, description, local cover and alt text on each service and project. A project names at least one service and one specialist. Both lists are required. The [portfolio query](../../tests/fixtures/portfolio/site/portfolio.ts) resolves them in the order written. The [service page](../../tests/fixtures/portfolio/pages/services/%5Bid%5D.astro) derives its gallery from visible projects.

A project is public unless marked `draft: true`. There are no dates, authors or topics. Both builds omit draft projects. A service without visible work still explains the offer and links to the home gallery. [Bookbinding](../../tests/fixtures/portfolio/content/services/binding/index.md) is a public service. The [indexing policy](../../tests/fixtures/portfolio/site/indexing.ts) excludes it from search and the sitemap.

## Add a project

Use a disposable copy. Create `projects/tides/index.md` under the fixture's content directory. For this exercise, copy `projects/harbour/harbour.svg` beside it as `tides.svg` and `projects/peaks/peaks.png` as `proof.png`. The latter is the High Pass sample for personal use. [Replace it](../../README.md#license) before a commercial launch.

```md
---
title: Tide atlas
description: A pocket guide to the shoals.
cover: ./tides.svg
alt: A sailboat and lighthouse at dusk
services: [binding, press]
specialists: [ada]
---

![A proof of the mountain insert](./proof.png)
```

The layout supplies the page title. Start body headings at `##`. Store media beside its record, including draft media. Every file placed in `public/` ships.

Run `pnpm build:fixtures portfolio` after each edit. Inspect the HTML in both `.checks/portfolio/preview/` and `.checks/portfolio/production/`. Each directory route ends in `index.html`.

1. Find Tide atlas on `/`, `/projects/tides/`, `/services/binding/` and `/services/press/`. Change Ada Bell to Ada Fox once in `specialists/ada.json`. All three public projects should credit Ada Fox.
2. Change `services` to `[illustration]`. The project moves to `/services/illustration/` alongside the two original projects. Binding returns to its empty state. Screen printing keeps Mountain proofs.
3. Set `draft: true` in the frontmatter. The route and all Tide atlas listings disappear. Remove the project folder and build again. The same two projects remain.

## Repair a broken link

With Tide atlas public, try `services: [missing]`. The build identifies the project, the `services` field and the missing ID. Restore `services: [press]` or add a real service with the intended ID. Rebuild and follow the new listing back to its service. Changing a specialist's display name is safe. Renaming a JSON file requires updating its references.

After [local setup](../development/contributing.md), run `pnpm check` and `pnpm test:browser tests/portfolio.spec.ts` to check the assembled output and the keyboard journey with scripts off. The product owns its [layout](../../tests/fixtures/portfolio/site/Layout.astro), artwork, URLs and relationships. The reusable [Document](../../src/platform/assembly/Document.astro) supplies the skip target and discovery metadata.
