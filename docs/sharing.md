# Sharing and structured data

[Document](../src/platform/assembly/Document.astro) uses the canonical URL, title and description of each indexable production page. The official sitemap uses the same product indexing policy. Preview, excluded pages and errors omit canonical links, social metadata and JSON-LD. Use a language tag with a region if the audience warrants one. For example, `language="en-US"` produces `og:locale="en_US"` while `language="en"` leaves the region unspecified.

## Choose artwork for your channels

For [Open Graph](https://ogp.me/) and large image cards, import a local PNG or JPEG alongside your layout. Pass `shareImage={{ asset: artwork, alt: '…' }}` with a description of what the image shows. Astro supplies the file URL and dimensions. Omit the prop and import for a text-only site. That leaves a summary card without artwork. Channels that require an image may skip the preview.

The [sample layout](../src/site/Layout.astro) uses a 1200 × 630 PNG of about 100 KB for flat artwork. A photo may compress better as JPEG. Choose the crop and byte budget for your own channels. The shared checks decode the built file and compare dimensions without imposing the sample's size.

## Supply accurate data

Pass one JSON-serializable object as `jsonLd` on the pages it describes. The sample identifies the website on its home page using `Astro.site.href`. Use the product's actual entity and visible facts. Leave the prop out when there is nothing to describe. Ordinary questions and answers work as HTML. The template infers no FAQ, price or review claims.

Keep the data as an object until rendering. Document escapes less-than signs during serialization so a literal `</script>` stays inside the data block. No client code is required.

Adapt [product assertions](../tests/product-sharing.test.mjs) when replacing the sample. After [local setup](development/contributing.md#set-up-a-clean-copy), run `pnpm check:site` to validate the generated files. For the [isolated caption containing markup](../tests/sharing.spec.ts), run `pnpm check` then `pnpm test:browser --project=template tests/sharing.spec.ts`. These checks cover local output. Actual preview crops, indexing and search appearance depend on the receiving service.
