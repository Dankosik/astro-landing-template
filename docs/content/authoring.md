# Choose how to write the site

Start with what a reader needs to find. Keep ordinary landing pages in Astro. Introduce a collection when several views depend on the same records.

| Reader task | Starting point | What an author changes |
| --- | --- | --- |
| Read a guide at a fixed URL | [Standalone Markdown](#one-document) | One document and nearby images |
| Find an article by date, author or topic | [Journal](editorial.md) | An article with references to authors and topics |
| Follow a service to examples of the work | [Studio](structured-data.md) | A project with references to services and specialists |

## One document

Try this in a fresh copy of the print sample. The example replaces the print guide at `/printing/`. Keep your own route, layout and indexing rules when adapting it.

```sh
mkdir -p src/site/print
cp tests/markdown/stress.md src/site/print/guide.md
cp tests/markdown/peaks.png src/site/print/
```

Replace [printing.astro](../../src/pages/printing.astro) with this page.

```astro
---
import Layout from '../site/Layout.astro';
import { Content } from '../site/print/guide.md';
---

<Layout title="Print guide" description="Choose paper and a frame for your High Pass print.">
  <article class="article guide">
    <h1>Print guide</h1>
    <Content />
    <p>
      <a href="/">Back to High Pass</a>
    </p>
  </article>
</Layout>

<style>
  .guide {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .guide :global(* + *) {
    margin-top: 1em;
  }
  .guide :global(h2) {
    font-size: 1.5em;
    font-weight: 600;
  }
  .guide :global(:is(ul, ol)) {
    list-style: revert;
    padding-inline-start: 1.5em;
  }
  .guide :global(pre) {
    white-space: pre-wrap;
  }
  .guide :global(table) {
    width: 100%;
    table-layout: fixed;
  }
  .guide :global([data-align='left']) {
    text-align: left;
  }
  .guide :global([data-align='center']) {
    text-align: center;
  }
  .guide :global([data-align='right']) {
    text-align: right;
  }
</style>
```

Run `pnpm build:fixtures site` and inspect `.checks/production/printing/index.html`. Edit `src/site/print/guide.md` and rebuild. The route supplies the sole H1 and styles for the prose. The body starts at `##`. Use trusted local files only. Keep scripts, event handlers and inline styles out of the source.

* Put the image beside the document and use `![Description](./peaks.png)`. Check the spelling and case of the path relative to the Markdown file. If an image lacks dimensions, use a local image with intrinsic size. Replace the sample artwork before commercial use.
* Use the generated heading ID when linking. The two “Content” headings use `#section-content` and `#section-content-1`. The skip link reserves `#content` for the main landmark. Give repeated headings descriptive names if their order might change and update incoming links. Check the target in the built page, including Cyrillic characters.
* Style code, lists and tables in the product. Keep long lines readable on a phone and include visible focus for keyboard links. Check the page at 320px with enlarged text.

## A collection in your own site

Run `pnpm build:fixtures editorial portfolio` to compare both examples. Open their sources under [editorial](../../tests/fixtures/editorial/) or [portfolio](../../tests/fixtures/portfolio/). The generated directories under `.checks/` are disposable.

1. Follow [replacement](../replacing.md). Replace `src/pages/` and `src/site/` with the chosen example’s `pages/` and `site/`, keeping [robots.txt.ts](../../src/pages/robots.txt.ts) and `src/platform/`. Replace the root `public/` with the example’s `public/`. Remove obsolete downloads and branding.
2. Copy the example’s `content.config.ts` and `content/` into `src/`. Keep the relative media paths. The schema defines valid fields, the product query selects records and resolves relationships, and the pages choose URLs and presentation. Read [publishing](publishing.md) before adding private material. Anything in `public/` ships even if no page links to it.
3. Keep the existing `site` entry in [products.ts](../../tests/products.ts). Adapt the [product assertions](../replacing.md) for your reader’s journey, discovery policy and sharing data. Start from the [journal](../../tests/editorial.spec.ts) or [portfolio](../../tests/portfolio.spec.ts) journey, targeting the `site` servers. Leave fixture tests pointed at their own builds.
4. Run `pnpm build:fixtures site` for a quick look, then [verify the copy](../replacing.md#verify-the-copy). Check the first affected source and field on a schema error. For a broken reference, compare the ID with the target source and check its visibility. For a missing listing, check both the detail page and the links in the specific group.

## Check what readers can find

The [source checks](../../tests/content.test.mjs) read records independently of the pages. Adapt the relevant assertions in `tests/product.test.mjs` to your IDs, relationships and listing markup. Use the [file and link checks](../../tests/content.mjs) with the site's source in `src/` and output in `.checks/preview/` and `.checks/production/`. Compare expected URLs with both the emitted files and each list of links. A missing article can otherwise disappear from the archive and sitemap together while every remaining link still works.

Try adding a record with its media, changing its title, then hiding it. Check the original URL, reverse links, sitemap and generated assets at each step. For a dated site use the same test instant for the build and your expectations. The examples’ fixed clock applies only to fixtures.

To return to a single page, remove collection consumers, `src/content.config.ts`, `src/content/` and obsolete public files. Update the product tests. Keep the home, error page, indexing policy, robots endpoint and dependencies used by retained fixtures. Rebuild and inspect both profiles for stale URLs, assets and requests.

These paths use local files and static builds. A CMS, MDX, search, feeds and scheduled deployment remain separate product decisions.
