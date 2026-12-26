# Astro landing template

This is a source-owned foundation for fast marketing sites. A product team should start with the offer, design and visitor action. Every copy must work independently. Keep repository materials in English and report progress in the user's language.

## Start here

* **Building a site?** Follow [Building a landing page](docs/building-a-landing.md). Establish the audience, promise, primary action, destination and failure behavior. Keep the product's brief authoritative. Replace the sample completely.
* **Evolving the template?** Read the [vision](docs/vision.md), [architecture](docs/architecture/README.md) and [roadmap](docs/roadmap.md). Check the current tree. A proposed capability carries no implementation or release guarantee.
* **Changing a deployment?** Read [Delivery](docs/delivery.md). Publishing, sending real submissions and enabling third-party services need explicit authorization.

## Design rules

1. Use static Astro pages, semantic HTML and Tailwind CSS. Prefer native behavior. Add small, local TypeScript or light DOM custom elements only for an interaction that needs them. Preserve the primary action without JavaScript where promised.
2. The product owns sections, content, design tokens, assets, brand, destinations and business policy. Keep heroes, pricing, testimonials and other visual blocks out of the platform. Never treat the reference site's appearance as a default design.
3. Use platform standards and Astro first, mature integrations second. Add shared behavior for a concrete failure or recurring assembly task. Preserve ordinary HTML, CSS, URLs and HTTP at the boundary. Avoid parallel routers, component dialects, custom compilers and mandatory generators.
4. Independent capabilities never import assembly or product code. Assembly composes capabilities, accepts product data and leaves a direct escape hatch. A site with features switched off must incur no client code, network traffic, credentials or runtime infrastructure for them.
5. Treat every byte of the static build as public. Preview must prevent indexing and real commercial side effects. Keep third-party requests off by default. Never claim a form was accepted from a click, a redirect or an ambiguous response.

## Working agreement

Keep main read-only during development. Isolate mutable work, preserve unrelated changes and publish or merge only when asked. Follow [Contributing](docs/development/contributing.md). Verify the affected output, including mobile and keyboard behavior for UI changes. Before claiming readiness, state what the next site reuses, what the product still owns and which checks actually ran.
