# Building a landing page

Start from a product brief and a clean copy of this project. The fastest path is a static site with one clear action. The example is a disposable product. Keep the document assembly and the delivery checks.

## 1. Understand the visitor

Before choosing sections, describe who arrives, what they need to decide and what would convince them. Agree with the product owner on the primary action, destination and what counts as success. Confirm the language, canonical domain and any data collection. Keep these decisions in the brief.

For a print, a [single download link](../src/pages/index.astro) can be enough. Show the artwork and put the format, aspect ratio and permitted use beside the link. Skip email collection. [Download with the keyboard and JavaScript off](../tests/product.spec.ts) and compare the saved file with the studio's approved original.

Combine decisions as the offer requires. A visitor might try a sample before choosing a plan. The brief leaves the layout to the product team.

| Visitor's decision | Facts to confirm and show by the action | Who can confirm the result and how to check |
| --- | --- | --- |
| Will this work for me? | Show a representative example, limitations and usage rights. Say what opens or downloads. | The product team supplies the demo or file. Open the demo or verify the downloaded file in the browser. |
| Should I continue to booking or checkout? | Name the operator, the next step and any commitment. | Follow every link to the agreed destination with requests intercepted locally. Only the operator can confirm completion. |
| Should I send an enquiry or join the waitlist? | Explain why each field is needed, who follows up and how to check a request. Include timing only if confirmed. Joining the list grants no access by itself. | The receiver confirms acceptance. Test acknowledgement, rejection and a lost reply with synthetic data. |
| Should I buy or subscribe? | Show the selected offer, price, currency, billing interval and applicable cancellation or return terms. Say when a charge occurs. | Compare the page and checkout with the merchant's approved terms for that offer. Require the transaction service's confirmation before reporting a sale. |

Use the same visible facts for [sharing and structured data](sharing.md#supply-accurate-data). Omit claims the product owner cannot support. If a destination is missing, use a harmless local stand-in and record who must resolve it before release. Preview must never create a real lead, order or subscription.

### An introductory call or an enquiry?

Suppose a studio offers an introductory call. “Book an introduction” near the top and “Schedule an introduction” at the end both open the studio's calendar to choose a time. Say so beside each link. Use one agreed URL for both and [check each placement independently](replacing.md). Give “What happens on the call?” its own link to the explanation. Reaching the calendar proves the handoff. A reservation still needs confirmation from the scheduler.

If the studio wants enquiries instead, replace the booking invitations with “Send an enquiry”. Explain who reviews the request and how to follow up. Suppose the studio has no agreed reply time or destination. Omit the turnaround promise and use a [local test receiver](#add-one-managed-form) with fictional data. Record the release blocker in the brief. The studio owner must approve the recipient, destination and recovery contact before the form goes live.

Follow [commercial interactions](commercial-interactions.md#formcarry-contract) for both submission paths. Explain recovery before native navigation. With the enhancement, test correction after rejection and keep the input on an uncertain reply so visitors can check before resending. A click or redirect cannot establish acceptance. Even after the receiver acknowledges the enquiry, inbox delivery needs separate evidence from the mail service.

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

1. Start with the [quote page](../tests/fixtures/forms/pages/contact.astro) and its [plain sibling](../tests/fixtures/forms/pages/index.astro). Keep the form and module in the product page. Leave the shared document alone. Use one labelled, uniquely named text control per approved field. Each key in `messages.fields` must match the control's `name`. Its `id` connects the label and the error element. For example, use `name="project"`, `id="brief"`, `aria-describedby="brief-error"` and `fields.project` with a useful correction. Match the names and validation rules at the receiver. Keep the submit button, recovery advice and initially empty status region.
2. Rewrite all messages. Pass the [Formcarry adapter](../src/platform/forms/formcarry.ts) to the [enhancement](../src/platform/forms/enhance.ts) with `enhanceForm(form, messages, { submit: formcarry })`. It waits up to ten seconds for the complete reply. Only a [positive acknowledgement](commercial-interactions.md#formcarry-contract) clears the form. Provide a real way to check an uncertain submission before sending again. A native submission navigates away, so show this advice before the button too.
3. In [the product list](../tests/products.ts), add `form: contact` to the `site` entry. Leave `fixtureForm` on the `forms` entry so the two browser suites can run concurrently. For another route, specify the directory and the file containing the script, for example `{ ...contact, path: '/request/', entry: 'src/pages/request.astro' }`. In your own page's frontmatter, replace the fixture's action with the matching local destinations below. [Test the product form](browser.md#test-the-product-form) with synthetic data.

   ```ts
   const action = Astro.site ? 'http://127.0.0.1:4413/s/test' : 'http://127.0.0.1:4412/s/test';
   ```

4. For a separately authorized release, use the public Formcarry endpoint only in the production build. Configure the recipient, spam rules, retention and follow-up in the product's account. No private key belongs in Astro. Give preview its own isolated destination or omit the form and explain why it is unavailable. Pair the page with the [host policy](delivery.md#enable-a-managed-form). Check both browser paths on the chosen service before relying on them.

To remove the integration, replace the form and its script with the new action, drop the site's `form` entry, unset the form settings and rebuild. Verify that the site emits no executable assets, remote hints or receiver traffic and that Caddy blocks forms again. The test fixture can remain without adding anything to the distribution.

### Choose other capabilities

* For a multilingual brief, map [equivalent pages](localization.md) once and keep optional articles as ordinary Astro routes. Localize feedback and recovery advice as well as sales copy.
* For short notes, start with a link to the answer. Add the [native dialog](dialog.md) only where staying on the current page matters. A disclosure can use ordinary `details`.
* For [measurement or campaign fields](privacy.md), decide the purpose, recipient, identifiers, permission and retention first. The same choices work without an analytics adapter. Keep public settings separate from credentials.
* To recover a saved enquiry after a lost response, use the [first-party service](receiver.md) with its own storage and operator. [Test the site with separate recipients](browser.md#test-a-first-party-product-form) for preview and production. Keep one recipient for each intent. Never fail over from an uncertain managed POST.

The [combined example](browser.md#optional-capabilities) composes these in product files. Copy only the pieces you need. Update the product's expected routes, scripts, destinations and HTTP permissions in the verification suite together with the site. Keep the simple replacement builds as controls.

## 4. Verify the visitor journey

After [local setup](development/contributing.md#set-up-a-clean-copy), run `pnpm check:site`. Inspect the built site on a phone-sized viewport and a desktop. Follow the main action to its observable outcome, exercise a missing URL and inspect [what the browser downloads](browser.md). For external actions, verify the destination without creating a real side effect.

Build and verify the [delivery profile](delivery.md) separately. Report the working journey, required host settings, product decisions still open and anything that could only be checked after deployment.
