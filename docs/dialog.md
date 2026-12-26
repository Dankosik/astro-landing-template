# Open a note without leaving the page

Start with a working link. The [garden planner](../tests/fixtures/dialog/pages/index.astro) links to a [static page](../tests/fixtures/dialog/pages/notes.astro) with sections for the visit and the fee. Each section and its dialog render the same [product copy](../tests/fixtures/dialog/site/notes.ts) through [one component](../tests/fixtures/dialog/site/Note.astro). This duplicates a little HTML and avoids another request when the visitor opens the note.

## Add the enhancement

Use a unique dialog ID and a visible heading. Point each opener’s `data-dialog` at that ID. Keep the `href` pointed at the useful destination. In this example the product also renders `<VisitNote />` inside `<section id="visit">` on `/notes/`.

```astro
---
import VisitNote from '../site/VisitNote.astro';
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

Call [`enhanceDialogs()`](../src/platform/dialog/enhance.ts) once in a local Astro module on each page with dialogs. The [fixture panel](../tests/fixtures/dialog/site/Panel.astro) includes the module so Astro can share it across instances. On the [reference host](delivery.md), include the enhanced document paths and explicit indexes in `SCRIPT_PATHS`, for example `SCRIPT_PATHS="/ /index.html /other/ /other/index.html"`. The dialog needs only local script permission. It has no endpoint or storage.

Keep the named close button first in the tab order. The browser focuses it on open, keeps the rest of the page inert, handles Escape and returns focus to the opener. The module preserves modified clicks and only cancels navigation after `showModal()` opens the dialog. Missing support, a missing close button or an unavailable module leaves the ordinary link usable.

Own the styling in the product. Give long notes room to scroll, allow text to wrap and keep the focus outline visible. The [panel styles](../tests/fixtures/dialog/site/panel.css) contain scroll gestures on the dialog and backdrop where supported. The [club page](../tests/fixtures/dialog/pages/other.astro) uses the same behavior in a bottom sheet. Both avoid animation. If adding motion, honor reduced motion locally.

## Verify or remove

After `pnpm check`, run `pnpm test:browser tests/dialog.spec.ts`. The [Chromium checks](../tests/dialog.spec.ts) cover both presentations, keyboard and pointer interaction, open and closed axe scans, 320 CSS pixels with 200% text, emulated 2× pinch zoom and fallback navigation. Check desktop browser zoom, screen readers and physical touch devices separately.

Remove the dialog markup, module, product styles and `data-dialog` attributes. Keep the links and detail page. Remove any path from `SCRIPT_PATHS` that no longer needs local scripts and rebuild. Verify the destination with scripts disabled. The [native FAQ](../tests/fixtures/dialog/pages/faq.astro) and the text-only replacement exercise pages without dialog assets or permissions.
