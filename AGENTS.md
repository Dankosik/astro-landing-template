# Astro landing template

This is a source-owned foundation for fast marketing sites. A product team should start with the offer, design and visitor action. Every copy must work independently. Keep repository materials in English and report progress in the user's language.

**Think like a maintainer.** You are responsible for the code you write and the decisions you make. Exercise independent engineering judgment. Make choices as if you will be the one maintaining, debugging, and evolving this project for years to come.

## Start here

* **Building a site?** Start with [the visitor's decision](docs/building-a-landing.md#1-understand-the-visitor). Keep the product's brief authoritative and [replace the sample completely](docs/building-a-landing.md#2-replace-the-example).
* **Adding a page?** [Compose the page](docs/building-a-landing.md#3-compose-the-page), set [indexing and sharing metadata](docs/sharing.md) and [test navigation to it](tests/product.spec.ts).
* **Writing content?** [Choose a standalone Markdown page, a journal or a portfolio](docs/content/authoring.md). Check [publication and withdrawal](docs/content/publishing.md) before adding drafts or scheduled material.
* **Adding a commercial action?** [Choose a static link, download or receiver](docs/commercial-interactions.md#choose-the-smallest-useful-contract). Follow the [booking or enquiry example](docs/building-a-landing.md#an-introductory-call-or-an-enquiry) for repeated links, managed forms and missing destinations.
* **Choosing media?** See [photos and local type](docs/media.md).
* **Verifying the result?** [Choose the check for your change](docs/development/contributing.md#choose-the-smallest-meaningful-check). Use `pnpm check:site` to [verify the copy](docs/replacing.md#verify-the-copy), [check each repeated link](docs/replacing.md#check-each-place-a-visitor-can-act) and [review the visitor journey](docs/browser.md#review-the-visitor-journey).
* **Preparing or changing a deployment?** Follow [Delivery](docs/delivery.md). The [product team](docs/vision.md#where-responsibility-belongs) names the owner for [release and recovery](docs/delivery.md#release-and-recovery). Publishing, sending real submissions and enabling third-party services need explicit authorization.
* **Evolving the template?** Read the [vision](docs/vision.md), [architecture](docs/architecture/README.md) and [roadmap](docs/roadmap.md). Check the current tree. A proposed capability carries no implementation or release guarantee.

## Design rules

1. Use static Astro pages, semantic HTML and Tailwind CSS. Prefer native behavior. Add small, local TypeScript or light DOM custom elements only for an interaction that needs them. Preserve the primary action without JavaScript where promised.
2. The product owns sections, content, design tokens, assets, brand, destinations and business policy. Keep heroes, pricing, testimonials and other visual blocks out of the platform. Never treat the reference site's appearance as a default design.
3. Use platform standards and Astro first, mature integrations second. Add shared behavior for a concrete failure or recurring assembly task. Preserve ordinary HTML, CSS, URLs and HTTP at the boundary. Avoid parallel routers, component dialects, custom compilers and mandatory generators.
4. Independent capabilities never import assembly or product code. Assembly composes capabilities, accepts product data and leaves a direct escape hatch. A site with features switched off must incur no client code, network traffic, credentials or runtime infrastructure for them.
5. Treat every byte of the static build as public. Preview must prevent indexing and real commercial side effects. Keep third-party requests off by default. Never claim a form was accepted from a click, a redirect or an ambiguous response.

## Working agreement

Keep main read-only during development. Isolate mutable work, preserve unrelated changes and publish or merge only when asked. Follow [Contributing](docs/development/contributing.md). Verify the affected output, including mobile and keyboard behavior for UI changes. Before claiming readiness, state what the next site reuses, what the product still owns and which checks actually ran.
