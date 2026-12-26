# Photos and local type

Start with the product's actual content. A text page can use system type and omit image priority entirely. The [text fixture](../tests/fixtures/text/pages/index.astro) loaded no images or fonts and its heading was the largest paint at both tested widths.

## Match the image to its layout

The [photo study](../tests/fixtures/media/pages/index.astro) imports a licensed JPEG from the product source and uses Astro's `Image` twice. The original, crop, alt text and [credits](../tests/fixtures/media/public/credits.txt) belong to this example. Replace them together.

* Give each crop its intrinsic width and height. Match `sizes` to the CSS width of its container. Here `min(90vw, 48rem)` describes a single column. Choose candidate widths for the sizes and pixel densities your audience uses.
* Check the largest contentful paint on both small and large screens. Here the full photograph won on both. Astro's `priority` produced `loading="eager"` and `fetchpriority="high"`. The detail below the fold uses `loading="lazy"`. Chromium still fetched it before scrolling because it was close to the viewport.
* Keep the locked optional dependencies when installing. Astro 7.5.3 generated all ten WebP variants with its optional Sharp dependency alone. The shared image metadata checks also import Sharp directly as a development dependency. No image service or credentials are required.

Cold production loads through Caddy on macOS, Chromium 161, 1× pixel density. Sizes are response body bytes from Resource Timing, excluding headers.

| Viewport | Displayed width | Selected width | Full photo | Detail |
| --- | ---: | ---: | ---: | ---: |
| 390 × 850 | 351 px | 384 px | 4,766 | 3,674 |
| 1440 × 850 | 768 px | 768 px | 15,600 | 11,670 |

## Choose a font delivery path

Keep the [CSS import](../tests/fixtures/media/site/theme.css) and the [DM Sans notice](../tests/fixtures/media/public/dm-sans-license.txt) if you use this typeface. The bundler put both Latin subsets in the output. The English copy requested only the normal Latin variable file (36,932 bytes). If only the test fixture needs this package, move it to development dependencies and remove the notice from the shipping product.

For comparison, a separate build used `fontProviders.local()` with the same package's `dm-sans-latin-wght-normal.woff2`, normal style, weights 100–1000 and `display: "swap"`. It rendered `<Font>` in the head without preload. Both approaches built with outbound connections denied after a frozen install. Astro generated a metric-adjusted fallback, but its inline style triggered a `style-src-elem` violation under the [reference policy](delivery.md). The browser fetched no font. The CSS import worked under that policy.

A separate loopback control served the Astro variant without that policy and requested the same 36,932-byte file. With the font held for 500 ms after DOM readiness, the intro kept its two lines on mobile and one on desktop. Both variants showed readable fallback text during the delay and after an aborted response. A layout shift observer saw no mobile shift during the swap. Desktop shifts were approximately 0.00019 for the import and 0.00014 for the control. These short observations depend on the machine, font and copy.

Keep the existing CSS build target for the [tested Chromium environment](browser.md). The fixture uses relative type sizes, a system fallback and `font-size-adjust: from-font` as an enhancement. Recheck glyph coverage, wrapping and font failure on the browsers your site supports.

## Repeat the checks

Follow [local setup](development/contributing.md), run `pnpm check`, then `pnpm test:browser`. The [media tests](../tests/media.spec.ts) decode the generated candidates, compare the selected files with the displayed sizes and exercise a delayed, failed font response in preview and production. The [cold-load checks](browser.md) measure normal traffic separately. The alternative font build was a one-time comparison.
