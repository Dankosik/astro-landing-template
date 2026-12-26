# Open a note without leaving the page

Start with a working link. The [garden planner](../tests/fixtures/dialog/pages/index.astro) links to a [static page](../tests/fixtures/dialog/pages/notes.astro) with sections for the visit and the fee. Each section and its dialog render the same [product copy](../tests/fixtures/dialog/site/notes.ts) through [one component](../tests/fixtures/dialog/site/Note.astro). This duplicates a little HTML and avoids another request when the visitor opens the note.

## Add the enhancement

1. Write the note in `src/site/VisitNote.astro`. In `src/pages/notes.astro`, render it inside `<section id="visit">` with a visible heading. Check that the ordinary link from your home page reaches `/notes/#visit` with JavaScript off.
2. Put the opener and dialog in `src/site/VisitLink.astro`. Render `<VisitLink />` once in `src/pages/index.astro`. Use a unique dialog ID and point each opener’s `data-dialog` at that ID. Keep the original `href`.

```astro
---
import VisitNote from './VisitNote.astro';
---

<a href="/notes/#visit" data-dialog="visit">What happens on a visit?</a>
<dialog id="visit" aria-labelledby="visit-title">
  <button type="button" data-close>Close</button>
  <h2 id="visit-title">The site visit</h2>
  <VisitNote />
</dialog>
<script>
  import { enhanceDialogs } from '../platform/dialog/enhance';
  enhanceDialogs();
</script>
```

Call [`enhanceDialogs()`](../src/platform/dialog/enhance.ts) once in a local Astro module on each page with dialogs. The [fixture panel](../tests/fixtures/dialog/site/Panel.astro) includes the module so Astro can share it across instances. Keep the import and styles local to the component so plain pages can stay static.

Keep the named close button first in the tab order. The browser focuses it on open, keeps the rest of the page inert, handles Escape and returns focus to the opener. The module preserves modified clicks and only cancels navigation after `showModal()` opens the dialog. Missing support, a missing close button or an unavailable module leaves the ordinary link usable.

Own the styling in the product. Give long notes room to scroll, allow text to wrap and keep the focus outline visible. The [panel styles](../tests/fixtures/dialog/site/panel.css) contain scroll gestures on the dialog and backdrop where supported. The [club page](../tests/fixtures/dialog/pages/other.astro) uses the same behavior in a bottom sheet. Both avoid animation. If adding motion, honor reduced motion locally.

## Declare the pages

In [tests/products.ts](../tests/products.ts), update the existing `site` entry. List only directory paths that render dialogs. The local checks use this list to verify the build and set permissions on the test servers. The default script owner is `src/site/Panel.astro`. If you place the script in another file, set `dialogEntry` to that file, for example `dialogEntry: 'src/pages/index.astro'`. An undeclared dialog fails the [document checks](../tests/documents.mjs) with “unexpected dialog markup” on a static page.

```ts
{ name: 'site', source: 'src', root: '.checks', dialogs: ['/'] },
```

Configure [the host](delivery.md#allow-a-dialog-on-one-page) separately in preview and production. Caddy needs both the directory and its explicit index. For a site where the dialog is the only script, use the matching row below. A dialog needs no endpoint or storage.

| Page with the dialog | Setting on `site` | Caddy environment |
| --- | --- | --- |
| Home | `dialogs: ['/']` | `SCRIPT_PATHS="/ /index.html"` |
| Visit | `dialogs: ['/visit/']` | `SCRIPT_PATHS="/visit/ /visit/index.html"` |
| Neither | Omit `dialogs` | Unset `SCRIPT_PATHS` |

## Verify or remove

Adapt the [product assertions](replacing.md) for your pages, sharing metadata, link text and note. Keep the shared tests and fixtures. Run `pnpm check:site` after each product change and the [full checks](development/contributing.md#choose-the-smallest-meaningful-check) for shared changes. In both preview and production, verify the following.

* Inspect `.checks/preview/` and `.checks/production/`. Only the enhanced page should reference the dialog module. Check the directory and its explicit index over HTTP. Expect the same page, status 200 and `script-src 'self'` on both. A plain sibling and a missing URL (404) should keep `script-src 'none'` and request no script.
* In [your browser journey](../tests/product.spec.ts), check the actual module request and tab to the opener at phone and desktop widths. Press Enter. Confirm that Close has focus and Escape returns focus to the opener. Click the link and close button and check focus again.
* Disable JavaScript, then repeat with JavaScript enabled and the module request blocked. Confirm the request was actually blocked in the second run. In both cases, follow the link to `/notes/#visit`, check the target heading is in view and compare the note with the dialog text.

To move the enhancement, move the import and `<VisitLink />` to `src/pages/visit.astro`. Leave an ordinary link on the home page. Change the route and host settings together. Recheck both old URLs for zero script requests and the restrictive policy.

To remove it, replace the component with the original link and delete the unused component, module call and product styles. Keep the note. Remove the route declaration and both host permissions, preserving any needed for other features. Rebuild and repeat the checks. Look for leftover dialog markup, script files and product-specific CSS in both builds. Follow the link again with scripts on and off.

The [Chromium examples](../tests/dialog.spec.ts) also cover two presentations, open and closed axe scans, 320 CSS pixels with 200% text, emulated 2× pinch zoom and fallback navigation. The [native FAQ](../tests/fixtures/dialog/pages/faq.astro) and text-only replacement stay static. Check desktop browser zoom, screen readers and physical touch devices separately.
