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

This local example intentionally omits the production host. The container runs as UID 10001 and serves `/srv/site` without Node. The build context admits the Caddyfile and distribution, excluding `.env`, `.env.*` and `.checks` under the distribution. Inspect the complete build before packaging. The filter cannot catch credentials embedded in generated files.

## Enable a managed form

The [form example](building-a-landing.md#add-one-managed-form) needs HTTP Content Security Policy on every response. Leave all form settings unset for ordinary sites. For one enhanced page, set `FORM_PATH` to the exact directory URL path with a trailing slash (default `/contact/`). Caddy covers that page and its explicit `index.html`. Use trusted deployment values only, with one full endpoint URL including the form ID, no query, fragment or wildcard. Use HTTPS outside loopback.

| Deployment | Caddy environment | Permitted destination |
| --- | --- | --- |
| Production | `PRODUCTION_HOST` matches the canonical hostname and `FORM_ACTION` matches the built action | Only that endpoint on the matching host |
| Preview | Set only `PREVIEW_FORM_ACTION` to an isolated endpoint matching the preview HTML | Only the isolated endpoint |
| Missing or incorrect production host with a production action | No matching production policy | None |

On the enabled document, `form-action` permits the native POST, `connect-src` permits the same URL for fetch and `script-src 'self'` allows local scripts. Caddy grants all three even when the form has no enhancement. The [page checks](browser.md#declare-exceptional-behavior) still require zero script loads for a native form on an otherwise static page. Leave redirects and provider challenges off unless tested. Keep the restrictive policy everywhere else. Pass the same environment to the container when using Docker.

Keep the two environments separate. Never set the preview variable to a live endpoint or reuse the production hostname on a preview server. Preserve the actual Host through the edge and separate caches by host. A copied production page on a different host under this profile cannot post to the protected endpoint, even without JavaScript. An arbitrary file host that drops the policy, a proxy that rewrites Host or a client ignoring CSP falls outside this guarantee. Neither CORS nor noindex prevents a native POST. The public endpoint itself still needs provider-side abuse controls.

If delivery fails, remove the form permissions and restore the previous matching site and policy together. Existing tabs can retain the old document. Disable the endpoint at the provider if submissions must stop immediately.

## Enable optional document and proxy routes

Use only trusted deployment values. Leave unused settings unset. The [test configuration](../playwright.config.ts) shows concrete loopback examples. `PUBLIC_*` values in the [fixture builder](../tests/build.ts) are visible in generated files. For a real site, derive allowed origins and destinations from the approved environment. Do not copy test ports or the example domain.

| Setting | Scope |
| --- | --- |
| `SCRIPT_PATHS` | Space-separated document paths for local modules, including explicit indexes, such as `/ /index.html /de/ /de/index.html`. This alone allows no form or collector. |
| `EXTRA_FORM_PATHS` | Additional documents that share the form action. Include each directory path and its explicit index, as in [translated pages](localization.md). Keep them separate from `SCRIPT_PATHS`. |
| `REFERRER_POLICY` | Use `no-referrer` throughout campaign journeys. The default site keeps its original policy. |
| `EVENT_ACTION`, `EVENT_UPSTREAM` | Exact public same-origin URL ending in `/api/event` and the trusted collector upstream. The production host permits that connection on the selected script and form pages. Use HTTPS for a remote upstream. |
| `FORM_ACTION`, `RECEIVER_UPSTREAM` | For [durable acceptance](receiver.md), set the exact public same-origin URL ending in `/enquiries` and the receiver's private address. For managed forms leave the upstream unset. |

Both proxy routes require POST, `Sec-Fetch-Site: same-origin`, the production hostname, the corresponding action and an upstream. These browser checks cannot authenticate callers. Terminate TLS at a trusted edge, preserve Host and Fetch Metadata, and apply request limits. The reference routes drop cookies, authorization and referrer headers before forwarding. The event route also removes Origin and strips response cookies. Review the [provider data flow](privacy.md), including user agent and client IP. When another proxy precedes Caddy, validate forwarding and trust settings there before relying on counts.

Leave both production actions and upstreams unset on preview. Use an isolated preview form action where needed. On rollback close the affected routes, restore matching pages and permissions, then check old tabs and both hostnames. Preserve the [receiver database and recovery window](receiver.md#operate-and-recover) when changing code or destinations.

### Allow a dialog on one page

For a [dialog](dialog.md) on `/visit/`, add `dialogs: ['/visit/']` to the `site` entry in [tests/products.ts](../tests/products.ts). The test servers expand that directory into both URLs. Configure the deployed host separately. Set `SCRIPT_PATHS="/visit/ /visit/index.html"` on Caddy in each environment or pass `-e SCRIPT_PATHS="/visit/ /visit/index.html"` to `docker run`. Keep any other required paths. A dialog needs no form or event settings.

Run the [host checks](#verify-the-host), then inspect the actual responses through your edge. For example, run `curl -i "$ORIGIN/visit/"` and `curl -i "$ORIGIN/visit/index.html"` with `ORIGIN` set to the target origin without a trailing slash. Both should return 200 and the same page. For a dialog alone, expect `script-src 'self'`, `form-action 'none'` and no `connect-src` override of `default-src 'none'`. A plain sibling and a missing URL should retain `script-src 'none'`.

When moving the dialog, update the declaration and both host paths with the page change. Recheck both URLs of the old page while it is still reachable. Remove its permissions when it needs no scripts. After the last dialog, remove `dialogs` and unset `SCRIPT_PATHS` if no other page needs it. Rebuild, apply the matching host settings and verify the restrictive policy again.

## Verify the host

After `pnpm run build:fixtures`, run these from the repository root. The first requires native Caddy. The second requires a running local Docker engine.

```sh
node --test tests/delivery.test.mjs
pnpm test:container
```

The tests use disposable copies under `.checks/` and loopback HTTP. Native Caddy uses port 4491 for each site in sequence. Docker packages preview and production copies of the site and fixtures with declared forms, dialogs or consent controls, checks the running user and served tree, then runs the same HTTP checks on ephemeral ports. Both test a preview with no public host, a preview accidentally allowed by the host and a production build on two hostnames. The checks replace files in the disposable copies to verify revalidation. No step writes to the normal `dist/`.

To update Caddy, review the [official image](https://hub.docker.com/_/caddy) and release notes. Set `version` to the chosen release and run `docker buildx imagetools inspect "caddy:${version}-alpine"`. Update the version in [the tool pins](../.tool-versions) and the tag and top-level multi-platform digest in [the Dockerfile](../deploy/Dockerfile) together. Rerun both checks with the new versions.

## What another host must provide

* Serve directory indexes and redirect missing trailing slashes while preserving the path and query. Return the error document with status 404, `Cache-Control: no-store` and `X-Robots-Tag: noindex, nofollow` for direct error URLs and missing files, including missing assets.
* Revalidate documents and stable names with `Cache-Control: no-cache` and validators that change with the content. Reserve `/_astro/` for fingerprinted assets. Successful responses there can be immutable for one year.
* Match the [reference response policy](../deploy/Caddyfile) on documents, assets, redirects and errors. The default allows local styles, images and fonts and blocks executable scripts, embedding and form submissions. Apply any form exception only to its intended document and host as described above. Reject alternate hosts or add the noindex header to all their responses. Keep the public host in the cache key so indexing headers cannot leak across hosts.
* Keep preview destinations, analytics and secrets separate from production. Deploy only the intended build directory. Ensure no host feature injects tracking scripts or rewrites the published HTML.

## Release and recovery

Keep the previous output and matching host configuration. Publish content and policy together, retaining assets referenced by cached documents. Check the root, a nested page, the primary action, error status, canonical links, sitemap and indexing behavior on the intended domain. Restore the previous pair if those checks fail. Recheck through the public edge after rollback. Restoring files cannot undo an external submission.
