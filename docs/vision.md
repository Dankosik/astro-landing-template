# Your first commit should be the landing page

Imagine giving a coding agent a product brief tonight. By morning a visitor should be able to understand the offer and take its primary action on a phone. The product team should spend its review on the message, design, accuracy and conversion path.

This foundation is for small, fast marketing sites. It favors independent copies and portable static output. Products can remove unused capabilities, change the design completely and ship without coordinating with the template maintainers.

## Where responsibility belongs

| Solve once in the foundation | Decide for each product |
| --- | --- |
| Accessible document structure and predictable metadata | Audience, promise, language, copy and visual hierarchy |
| Local asset delivery, responsive layout checks and loading guidance | Brand, art direction, imagery, typefaces and motion |
| Canonical URL conventions, discovery and preview isolation | Public domain, indexable content and actual translations |
| Integration boundaries and honest failure states | Conversion goal, recipient, business rules and follow-up |
| Reproducible checks and a reference HTTP configuration | Host, credentials, data handling, rollout and recovery owner |

These are responsibilities. [The roadmap](roadmap.md) distinguishes available behavior from planned work.

## What makes a good addition

Ask what the next site would have to repeat or what visitor-visible failure it could silently introduce. Keep the smallest shared mechanism that solves that problem. Reconsider a requirement that forces a large workaround around a standard feature.

The strongest evidence is a second, visually unrelated site that can reuse the same technical foundation. A text page with an outbound link should ship no executable platform JavaScript. An interactive form should add behavior only where the form appears. A single-language product should have no translation runtime.

## Limits

The foundation has no house style. A page builder, a catalog of finished sections, a general application shell, a CMS and a mandatory backend would change the product. Evaluate those needs in the adopting site first.
