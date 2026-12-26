# Delivery and recovery

The deployable site is a static directory. Any host can serve it from the origin root. The host owns HTTP status codes, security headers, cache behavior, TLS and access control. A file upload alone cannot establish those guarantees.

## Build for the target

Install dependencies from the lockfile. Set public build inputs in the shell or CI environment. Keep secrets outside the build. Do not promote test fixtures.

```sh
pnpm build
caddy run --config deploy/Caddyfile
```

This serves a preview on loopback at port 8080. The HTML requests no indexing, allows crawlers to see that directive and advertises no sitemap. Protect confidential previews with authentication at the host. A crawler directive does not restrict access.

For production, substitute the actual domain in both commands. The first selects public metadata at build time. The second demonstrates the corresponding host setting.

```sh
SITE_ENV=production SITE_ORIGIN=https://www.example.org pnpm build
PRODUCTION_HOST=www.example.org caddy run --config deploy/Caddyfile
```

Production requires a complete HTTPS origin without a path. A preview must be rebuilt to become indexable. Preserve the public Host through any proxy. Set the production host only on the production server. The reference configuration sends an additional noindex header on every other host. The server binds to loopback by default. Terminate TLS at the public edge.

For a container, build the selected site first, then package it from the repository root.

```sh
docker build -f deploy/Dockerfile -t landing-local .
docker run --rm -p 127.0.0.1:8080:8080 landing-local
```

This local example intentionally omits the production host. The container runs a static server without Node. Set the public host in the runtime environment only for an authorized rollout.

## What another host must provide

* Serve directory indexes and return the error document with status 404 for missing content. Keep errors out of caches. Avoid a catch-all rewrite to the homepage.
* Revalidate documents and stable asset names. Reserve long immutable caching for fingerprinted assets.
* Apply the response policy to pages and errors. Keep the allowed resource origins and actions as narrow as the selected site requires. Check the actual responses through the edge, including alternate hostnames.
* Keep preview destinations, analytics and secrets separate from production. Deploy only the intended build directory. Ensure no host feature injects tracking scripts or rewrites the published HTML.

## Release and recovery

Keep the previous output and matching host configuration. Publish content and policy together, retaining assets referenced by cached documents. Check the root, a nested page, the primary action, error status, canonical links, sitemap and indexing behavior on the intended domain. Restore the previous pair if those checks fail. Recheck through the public edge after rollback. Restoring files cannot undo an external submission.
