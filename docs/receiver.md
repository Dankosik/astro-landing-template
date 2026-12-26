# First-party enquiries

Choose this option when a saved enquiry must survive a lost reply and a process restart. **Acceptance means the receiver committed the enquiry.** No email, CRM update or follow-up happens here. The static site and the [managed alternative](commercial-interactions.md) run independently of this process.

## Try it locally

Use the [pinned Node 24 and Caddy](../.tool-versions) from the repository root. The [server](../receiver/server.mjs) uses built-in SQLite. It creates the file and schema on first start. Keep one database per product, environment and form. The example's two languages submit the same form.

```sh
private_dir="$(mktemp -d)"
export RECEIVER_DB="$private_dir/enquiries.sqlite"
node receiver/server.mjs
```

In another terminal, check the loopback listener and serve the synthetic example. Stop other instances of the browser checks first. The example leaves the event collector disconnected.

```sh
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4499/readyz
pnpm build:fixtures integrated
PORT=4441 SITE_ROOT=.checks/integrated/production PRODUCTION_HOST=127.0.0.1 \
  FORM_ACTION=http://127.0.0.1:4441/enquiries RECEIVER_UPSTREAM=127.0.0.1:4499 \
  EXTRA_FORM_PATHS='/de/anfrage/ /de/anfrage/index.html' REFERRER_POLICY=no-referrer \
  SCRIPT_PATHS='/ /index.html /de/ /de/index.html /notes/ /notes/index.html' \
  caddy run --config deploy/Caddyfile
```

Expect 204 for readiness. This probes the schema and ability to obtain a write transaction. A full disk or later failure can still prevent a commit. Open [the English form](http://127.0.0.1:4441/contact/) or [the German form](http://127.0.0.1:4441/de/anfrage/) and use only synthetic data. Try disabling scripts. Return to the first terminal, stop the receiver with Ctrl+C and run `node receiver/operator.mjs list`. Restart with the same environment to retain the records. Remove the disposable private directory after the trial.

## Adopt the form

1. Use a standard POST to the exact same-origin `/enquiries` URL. Pass the [first-party adapter](../src/platform/forms/first-party.ts) once per form to the page enhancement. Keep instructions for correcting errors and an independent way to check uncertain outcomes on the page. Include an optional hidden `lang` of `en` or `de` for native replies. Keep keys out of cached HTML.
2. Match your controls and error messages to [the receiver's product policy](../receiver/enquiry.mjs). Both paths send UTF-8 URL-encoded fields once each. The example requires a single email address up to 254 characters and a nonblank message up to 2,000 UTF-16 code units after CRLF normalization. It permits optional `utm_source=newsletter`, `utm_medium=email` and `utm_campaign=spring` or `summer`. Remove the campaign entries when unused. The caller must enforce consent.
3. Configure the [reference proxy](delivery.md) with the matching production host, exact HTTPS action and private upstream. Only production should have the protected upstream. Forward the original Host and require same-origin Fetch Metadata on this route. Check browser support for that header. Keep the receiver private on loopback and expose only the POST via the proxy. The health probe and database stay private. Apply TLS, abuse limits and request deadlines at the edge. Disable request dumps and keep form data, URLs and idempotency headers out of logs.

### Outcomes and retries

| Response | Meaning and recovery |
| --- | --- |
| 200 accepted | Keep the opaque reference for reconciliation. Count an enhanced conversion only on a fresh acknowledgement with `replayed: false`. |
| 422 field errors | Correct the indicated fields. The receiver has saved nothing from this attempt. |
| 409 conflict | The same key already covers a different email address or message. Check the original outcome before making a new submission. |
| Lost, malformed or ambiguous reply, timeout or 503 | The write might have committed. Keep the input and consult the operator. Avoid automatic retries or sending to another recipient. |

Enhanced requests use `Accept: application/json` and a random UUIDv4 `Idempotency-Key`. A [write transaction](https://www.sqlite.org/lang_transaction.html) serializes lookup and insert. For **30 days from the first commit**, the same key, email address and message recover the original reference. Field order, display language and campaign metadata do not affect identity. After expiry the same key can create a second record even if cleanup has yet to run.

After an uncertain outcome, the enhanced form reuses the key while the visitor stays in the same document and submits the same controls to the same destination. It checks marketing permission and campaign expiry again on every attempt. If the first write committed, a replay leaves the original record unchanged and sends no new conversion event. If the first write failed, the receiver saves only the fields permitted on the successful attempt.

Changing the controls or destination starts a fresh intent. Reloading or leaving the page can lose retry protection. A native POST has the same commit guarantee, but no stable key. Refreshing a confirmation or posting again can duplicate it. Use the browser's Back action for corrections. Input restoration depends on the browser. The receiver never prints submitted values on the response page.

## Operate and recover

* **Storage.** Run one instance as a dedicated user with an absolute `RECEIVER_DB` path on a persistent local volume outside the checkout and served tree. Protect the directory with mode 0700 and database with 0600. Before a restart verify the volume and expected file are present. A missing file starts a new empty database. The store uses a rollback journal and [synchronous EXTRA](https://sqlite.org/pragma.html#pragma_synchronous). Durability depends on functioning filesystem locks and flushes. A volume loss can lose acknowledged records. Keep system time accurate for expiry.
* **Limits.** `RECEIVER_PORT` defaults to 4499. The service caps encoded bodies at 32 KiB and sets five-second header, request and idle socket timeouts. SQLite waits up to 500 ms for locks. Synchronous disk I/O blocks this small service. These are separate limits and cannot bound a hung disk. Monitor readiness, available space, failures and backup age.
* **Access and cleanup.** Only authorized operators with local database access should run `node receiver/operator.mjs list REFERENCE` or omit the reference to reconcile by time and contents. Output is private JSON. `acceptedAt` uses Unix milliseconds. Verify a visitor's identity separately before disclosing anything. Schedule `node receiver/operator.mjs purge` to delete records aged 30 days or more under the example policy. There is no background deletion. Agree on retention, purge frequency, access, encryption and backup expiry before activation.
* **Backup and restore.** Close the proxy route, send SIGTERM and wait for a clean exit. The receiver drains requests for up to six seconds before closing remaining connections. Copy the closed database to protected storage. After a crash keep the journal with the database and let SQLite recover before taking a clean copy. Test restoration to a separate private directory. Verify readiness, known records and references with the CLI. Reconcile any gap since the backup before reopening. A missing row on an older snapshot cannot settle an uncertain outcome.
* **Upgrade or rollback.** Back up first. Test the new code against a copy, including existing references and keyed replays. Upgrade the receiver before serving pages that reuse a key across attribution changes. An older receiver can reject these retries, and older open tabs can still generate a second key. Keep the compatible receiver in place when rolling back static pages. If schema changes prevent recovery, keep writes closed and reconcile newer records before any restore. Never overwrite the only current database.
* **Removal.** Disable the route even for old tabs, remove the form enhancement and action, unset the upstream and related form permissions, rebuild and stop the process. Retain the protected records and operator tooling for the agreed lifetime. Check the replacement site with no service running.

Run `node --test tests/first-party.test.mjs` for disposable persistence, HTTP and restart checks. These also run in `pnpm check`. The [browser checks](browser.md) exercise the static page and proxy. Verify the actual production volume, backup restore, host isolation and operational controls separately.
