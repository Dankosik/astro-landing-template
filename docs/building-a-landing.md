# Building a landing page

Start from a product brief and a clean copy of this project. The fastest path is a static site with one clear action. The example is a disposable product. Keep the document assembly and the delivery checks.

## 1. Understand the visitor

Identify who arrives, what they need to understand, which claims have evidence, what action they should take and what happens next. Confirm the destination, language, canonical domain and any data collection. Use a harmless local destination while a real one is unresolved. A preview must never create a real order, subscription or lead.

For example, a studio wants visitors to download a print. The action succeeds when the visitor receives the intended file. It requires a link, a local asset and a working download with JavaScript disabled. There is no reason to collect an email address.

## 2. Replace the example

| Area | Work owned by the product |
| --- | --- |
| `src/site/` | Set language, brand, shared page layout, theme, type, [sharing artwork and structured data](sharing.md) and indexing exceptions. Keep reusable visual sections here. |
| `src/pages/` | Write the actual offer in ordinary Astro and HTML. Include error recovery and any supporting or legal content the product needs. |
| `public/` | Replace the poster, downloadable files and favicon. Remove unused files and preserve notices for assets you keep. |
| `tests/` | [Replace product assertions](replacing.md) for actions, expected exclusions and accessible names. Keep the shared checks, which discover pages from the build. |

Remove unused example dependencies too. Review the generated output for old product names, domains, copy, artwork and links before handoff. The sample privacy text describes the example only.

## 3. Compose the page

Use the site layout for common chrome. Give every page a meaningful title, description, main heading and primary path forward. Add content directly in the page or extract product components when they clarify the design. Keep native links and controls usable with the keyboard. Use a unique anchor for each destination and keep it visible when focused.

Choose the layout, type scale and art direction for the brief. Provide intrinsic dimensions and intentional alt text. Use local, licensed fonts with coverage for the chosen language. Prefer [responsive images and local type](media.md) when displaying photos. Check both the narrow and wide compositions before increasing fetch priority. Respect reduced motion if you add transitions.

The base HTTP policy permits local images, type and external stylesheets on the same origin. It blocks scripts and forms. A new interactive feature must declare its real network needs, work with the resulting policy and stay absent from unrelated pages. Read [commercial interactions](commercial-interactions.md) before adding a receiver or tracker.

## 4. Verify the visitor journey

Run the [local checks](development/contributing.md). Inspect the built site on a phone-sized viewport and a desktop. Follow the main action to its observable outcome, exercise a missing URL and inspect [what the browser downloads](browser.md). For external actions, verify the destination without creating a real side effect.

Build and verify the [delivery profile](delivery.md) separately. Report the working journey, required host settings, product decisions still open and anything that could only be checked after deployment.
