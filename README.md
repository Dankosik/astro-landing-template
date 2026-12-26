# Astro landing template

**Your first commit should be the landing page.**

Start with a visitor, an offer and one action. The site owns every visual decision. The template supplies a static document, search and sharing metadata, a way to serve the build and checks for what a visitor actually receives.

[Build a landing page](docs/building-a-landing.md) · [Vision](docs/vision.md) · [Architecture](docs/architecture/README.md) · [Roadmap](docs/roadmap.md)

## Run a copy

Use Node from `.tool-versions` and the pnpm release in the package manifest. With mise, run `mise install` for Node and the Caddy reference server. Commands assume a POSIX shell.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

The sample is a small print studio offering a downloadable poster. Replace it in full. Its layout, artwork, type and copy belong to the example. There is no dependency on another checkout, a hosted service or a runtime JavaScript framework.

## Verify and build

```sh
pnpm check
pnpm exec playwright install chromium
pnpm test:browser
pnpm build
```

The browser suite uses Caddy on your PATH and the two builds produced by `pnpm check`. With just installed, `just check` and `just test-e2e` provide the same entry points. The default build in `dist/` is a non-indexable preview. The [delivery guide](docs/delivery.md) covers an explicit production build, host requirements and rollback.

## Scope today

The working path is a static site with a direct call to action. Managed forms, analytics, consent storage, translated routes and a server runtime are future work. See the [roadmap](docs/roadmap.md) before assuming any of them exists.
