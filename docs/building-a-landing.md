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

### Add one managed form

1. Start with the [quote page](../tests/fixtures/forms/pages/contact.astro) and its [plain sibling](../tests/fixtures/forms/pages/index.astro). Keep the form and module in the product page. Leave the shared document alone. Use one labelled, uniquely named text control per approved field. For example, replace `message` with `project`, change its label and instructions, link its error element as `project-error` and give `fields.project` a useful correction. Match the names and validation rules at the receiver. Keep the submit button, recovery advice and initially empty status region.
2. Rewrite all messages. The [enhancement](../src/platform/forms/enhance.ts) waits up to ten seconds for the complete reply, a local responsiveness choice for a small text form. Only a [positive acknowledgement](commercial-interactions.md#formcarry-contract) clears the form. Provide a real way to check an uncertain submission before sending again. A native submission navigates away, so show this advice before the button too.
3. In [the product list](../tests/products.ts), add `form: contact` to the `site` entry. Leave `fixtureForm` on the `forms` entry so the two browser suites can run concurrently. For another route, set the site's `form` to `{ ...contact, path: '/request/' }` with the trailing slash. In your own page's frontmatter, replace the fixture's action with the matching local destinations below. [Test the product form](browser.md#test-the-product-form) with synthetic data.

   ```ts
   const action = Astro.site ? 'http://127.0.0.1:4413/s/test' : 'http://127.0.0.1:4412/s/test';
   ```

4. For a separately authorized release, use the public Formcarry endpoint only in the production build. Configure the recipient, spam rules, retention and follow-up in the product's account. No private key belongs in Astro. Give preview its own isolated destination or omit the form and explain why it is unavailable. Pair the page with the [host policy](delivery.md#enable-a-managed-form). Check both browser paths on the chosen service before relying on them.

To remove the integration, replace the form and its script with the new action, drop the site's `form` entry, unset the form settings and rebuild. Verify that the site emits no executable assets, remote hints or receiver traffic and that Caddy blocks forms again. The test fixture can remain without adding anything to the distribution.

### Choose other capabilities

* For a multilingual brief, map [equivalent pages](localization.md) once and keep optional articles as ordinary Astro routes. Localize feedback and recovery advice as well as sales copy.
* For short notes, start with a link to the answer. Add the [native dialog](dialog.md) only where staying on the current page matters. A disclosure can use ordinary `details`.
* For [measurement or campaign fields](privacy.md), decide the purpose, recipient, identifiers, permission and retention first. The same choices work without an analytics adapter. Keep public settings separate from credentials.
* To recover a saved enquiry after a lost response, use the [first-party service](receiver.md) with its own storage and operator. Keep one recipient for each intent. Never fail over from an uncertain managed POST.

The [combined example](browser.md#optional-capabilities) composes these in product files. Copy only the pieces you need. Update the product's expected routes, scripts, destinations and HTTP permissions in the verification suite together with the site. Keep the simple replacement builds as controls.

## 4. Verify the visitor journey

Run the [local checks](development/contributing.md). Inspect the built site on a phone-sized viewport and a desktop. Follow the main action to its observable outcome, exercise a missing URL and inspect [what the browser downloads](browser.md). For external actions, verify the destination without creating a real side effect.

Build and verify the [delivery profile](delivery.md) separately. Report the working journey, required host settings, product decisions still open and anything that could only be checked after deployment.
