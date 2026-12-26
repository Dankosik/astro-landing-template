# Publish a printmaking journal

[Overprint](../../tests/fixtures/editorial/) is a complete example. A reader can start with the latest articles, browse the archive or follow a byline or topic. Every link works with JavaScript off.

## Start a product copy

Follow [Replace the sample](../replacing.md). Keep the Astro configuration, dependencies, `src/platform/` and `src/pages/robots.txt.ts`. Replace the other pages, site code and public files together. From `tests/fixtures/editorial/`, copy these paths into the product.

| Source | Destination | Decisions to revisit |
| --- | --- | --- |
| [content.config.ts](../../tests/fixtures/editorial/content.config.ts) and [content/](../../tests/fixtures/editorial/content/) | `src/content.config.ts` and `src/content/` | Required fields, references, filenames and publication rules |
| [pages/](../../tests/fixtures/editorial/pages/) | `src/pages/` | URLs, archive size, contents, recommendations and navigation |
| [site/](../../tests/fixtures/editorial/site/) | `src/site/` | Layout, type, colours, ordering and indexing |
| [public/](../../tests/fixtures/editorial/public/) | `public/` | Public brand assets |

Replace the sample authors, topics, articles and artwork. The High Pass image in `content/articles/peaks.png` is for personal use. Keep article images beside their Markdown. Files in `public/` ship regardless of publication status.

## Add an article

Create `src/content/articles/sleeves.md` and put your image `moon.jpg` beside it. In this example, the author [jo](../../tests/fixtures/editorial/content/authors/jo.json), topic [paper](../../tests/fixtures/editorial/content/topics/paper.json) and related article [folds](../../tests/fixtures/editorial/content/articles/folds.md) already exist.

```md
---
title: Cut a sleeve
summary: Make a sleeve for the lunar print.
published: "2025-04-03T08:00:00Z"
author: jo
topics: [paper]
related: [folds]
---

## Cut a sleeve

Leave a finger’s width above the print.

![Earth over the Moon](./moon.jpg)
```

Use lowercase letters, digits and single hyphens for the filename stem. The filename gives the article its ID and URL, here `/articles/sleeves/`. To revise the title or body, edit the same file. Set `updated` to an instant at or after `published` to display a revision date. Use quoted UTC timestamps with whole seconds. A draft (`draft: true`) or a future article stays out of both builds until eligible. A static site needs a fresh build and delivery to reflect changes.

Use one author and at least one topic. Add new people as JSON files with `name` and `bio` in `src/content/authors/` and topics with `name` and `description` in `src/content/topics/`. Reference the stems directly. The optional `related` list names other articles. A hidden recommendation disappears from the rendered links.

The layout supplies the title. Start sections at `##` to include them in the contents. Use relative image paths and descriptive alt text. See [the proofing article](../../tests/fixtures/editorial/content/articles/proofing.md) for repeated headings, footnotes and tables. Check fragment links again when changing headings.

## Check the result

The [journal query](../../tests/fixtures/editorial/site/journal.ts) orders articles newest first, breaking ties by ascending ID. With the example data, adding `sleeves.md` places it between `proofing` and `folds`. Check the home page, `/archive/`, `/archive/2/`, `/authors/jo/`, `/topics/paper/`, both neighbours and the production sitemap. The archive shows two articles per page. It keeps its first page even when empty. Authors and topics keep their own pages too. The [indexing policy](../../tests/fixtures/editorial/site/indexing.ts) leaves `/topics/binding/` reachable with `noindex`.

In this repository, edit the fixture under `tests/fixtures/editorial/`, run `pnpm build:fixtures editorial` and inspect `.checks/editorial/{preview,production}/`. Run `pnpm check` before `pnpm test:browser tests/editorial.spec.ts`. In a product copy, adapt the [artifact checks](../../tests/editorial.test.mjs) and [keyboard journey](../../tests/editorial.spec.ts) to the product’s own output, labels and routes. Follow the [verification steps](../replacing.md#verify-the-copy).
