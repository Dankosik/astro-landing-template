# Browser checks

Follow [local setup](development/contributing.md), then run `pnpm check` and `pnpm test:browser`. Playwright starts Caddy on loopback ports 4391–4396. It loads the preview and production files for every [product](../tests/products.mjs). Both use loopback hostnames. The [delivery checks](delivery.md) cover the public Host policy separately.

The automated target is the Chromium bundled with the locked Playwright version. The examples require native links, keyboard access and a download. Their automated checks use Chromium's layout shift and largest contentful paint observations. No product brief establishes a wider browser matrix. Choose additional engines and devices from the adopting site's audience. Physical iOS, Android, Firefox, Safari, assistive technology and real browser zoom remain unverified.

## What survives a replacement

* [Shared checks](../tests/site.spec.ts) discover HTML from each build. They check image decoding, horizontal overflow, the visible skip-link outline and keyboard focus transfer to the main landmark at widths 320, 390, 768 and 1440. At 320 they repeat the overflow check with 200% root text. At 320 and 768 they request reduced motion and check for running animations after loading. The other widths keep normal motion.
* Listeners installed before navigation report uncaught exceptions, failed requests, HTTP errors, console errors and content policy violations. Only the expected error document and its 404 console diagnostic are exempt. A control deliberately triggers an image policy block, a missing image and an exception. Axe runs separately on ordinary pages and the nested error response.
* Keep the actual action in the product tests. The [text example](../tests/text.spec.ts) follows its link by keyboard with JavaScript disabled. Playwright fulfills the reserved destination locally. This proves navigation only.

## Cold-load comparison

After building the fixtures, repeat the [measurements](../tests/performance.spec.ts) with one worker.

```sh
pnpm test:browser tests/performance.spec.ts --repeat-each=3 --workers=1
```

Each JSON line describes one fresh production home page at 850 CSS pixels high, 1× pixel density and no artificial network delay. The sample ends 500 ms after load, font readiness and the first largest contentful paint candidate. It records the latest candidate, individual layout shifts without recent input and completed response body bytes by Playwright resource type. A separate control inserts content after paint and requires a positive shift.

Three local runs on macOS with Chromium 161 and Caddy 2.11.9 produced the following results. Byte counts and the largest element were stable within each row. Times are ranges in milliseconds. The last column shows the largest single shift observed.

| Page | Width | HTML | CSS | JS | Fonts | Images | Largest paint | Shift |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| Site | 390 | 1607 | 3719 | 0 | 36932 | 1802 | SVG, 48–72 | 0.00038 |
| Site | 1440 | 1607 | 3719 | 0 | 36932 | 1802 | SVG, 48–64 | 0.00037 |
| Text | 390 | 805 | 2117 | 0 | 0 | 0 | Heading, 24–52 | 0 |
| Text | 1440 | 805 | 2117 | 0 | 0 | 0 | Heading, 32–40 | 0 |
| Media | 390 | 1271 | 2673 | 0 | 36932 | 8440 | WebP, 32–44 | 0 |
| Media | 1440 | 1271 | 2673 | 0 | 36932 | 27270 | WebP, 32–40 | 0.00019 |

These are local observations. Content, compression, font timing and machine load can change the results. The short window cannot establish full-visit CLS or visitor performance. Keep numerical budgets product-specific and justify them with repeated evidence.
