# Astro landing template

**Your first commit should be the landing page.**

Start with a visitor, an offer and one action. The site owns every visual decision. The template supplies a static document, search and sharing metadata, a way to serve the build and checks for what a visitor actually receives.

[Build a landing page](docs/building-a-landing.md) · [Vision](docs/vision.md) · [Architecture](docs/architecture/README.md) · [Roadmap](docs/roadmap.md)

## Run a copy

Choose **Use this template** on GitHub to create your own repository. Clone it and open the project directory.

Use Node from `.tool-versions` and the pnpm release in the package manifest. With mise, run `mise install` for Node, the Caddy reference server and the repository checks. Commands assume a POSIX shell.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

The sample is a small print studio offering a downloadable poster. [Replace it in full](docs/replacing.md). Its layout, artwork, type and copy belong to the example. There is no dependency on another checkout, a hosted service or a runtime JavaScript framework.

## Verify and build

Run `pnpm check:quick` for source feedback without a build. To verify the current site, put Caddy on your PATH, install Chromium once and run the [product check](docs/development/contributing.md#choose-the-smallest-meaningful-check).

```sh
pnpm exec playwright install chromium
pnpm check:site
```

This rebuilds preview and production, checks the files and exercises the visitor journey in Chromium. The sample downloads the print with JavaScript off and compares its bytes with the original. [Replace the assertions](docs/replacing.md#verify-the-copy) with your own promises.

For shared changes and before shipping, run the full checks.

```sh
pnpm check
pnpm test:browser
pnpm test:container  # requires a running Docker engine
pnpm build
```

`pnpm check` checks source, builds the site and [isolated examples](docs/browser.md#optional-capabilities) in both modes and tests the results over HTTP. The browser and Docker suites reuse those builds in `.checks/`. With Just installed, `just test-e2e` combines the check and browser stages.

`pnpm build` writes only the current site to `dist/`. The default build is a non-indexable preview. The [delivery guide](docs/delivery.md) covers an explicit production build, host requirements and rollback.

## Scope today

The sample is form-free and ships no executable JavaScript. Choose [translated pages](docs/localization.md), [native dialogs](docs/dialog.md), [consent, events and campaign fields](docs/privacy.md), a [managed form](docs/building-a-landing.md#add-one-managed-form) or a [first-party receiver](docs/receiver.md) as needed. The examples use synthetic data and loopback destinations. Live provider behavior remains unverified.

## License

The code and documentation are available under the [MIT License](LICENSE).

The sample High Pass [poster](public/high-pass.svg) and [sharing image](src/site/high-pass.png) are for personal use. Replace both before launching a commercial site. DM Sans is distributed under the [SIL Open Font License](public/dm-sans-license.txt). The [media fixture credits](tests/fixtures/media/public/credits.txt) cover the Earthrise photograph.
