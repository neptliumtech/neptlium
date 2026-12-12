# Stripe snapshot webhook incident (from 2026-11-30): recovery and release package

Endpoint: `we_1UDIwnGGERAhU93mz9TxukUq` -> `https://api.neptlium.com/v1/webhooks/stripe` (live).
Stripe reported 654 failed delivery attempts and will disable the endpoint on **2026-12-09 22:45:30 UTC**.
Related: [provider webhook fencing runbook](provider-webhook-fencing.md), PR #225.

## CURRENT: status on 2026-12-10 (read-only evidence)

| Evidence | Result |
| --- | --- |
| `GET https://api.neptlium.com/v1/version` | `build_id 4ff9b49c9bb735b52dcc44af194f6190d0fe2d45`, unchanged |
| Production and Dev `supabase_migrations.schema_migrations` | 52 versions each, latest `20261206120000_fenced_provider_webhooks_and_nxn_membership` |
| SHA-256 of the statement recorded for `20261206120000` (Production and Dev) | `d79a76860a84e91489296f0adffdb276783492d20a689bbd5d8e33af63c790f9`, equal to this PR's file at every commit since `710d1778` |
| Production fenced functions | `claim`, `finish`, `fail`, `renew_provider_webhook_v2`, `due_provider_webhooks_v2` and `due_scoped_provider_webhooks_v2` exist; `service_role` may execute them, `anon` and `authenticated` may not; argument lists match the calls in `4ff9b49c` |
| Production `provider_webhook_inbox`, `subscriptions`, `stripe_subscription_bindings`, `provider_observation_evidence_v2` | 0 rows each; `pg_stat_user_tables.n_tup_ins` 0 for each (`stats_reset` is null) |
| Disable date | Passed. Endpoint state is unknown without Stripe Dashboard access |

**Defect 2 is cleared in both environments.** The migration was applied outside the repository merge path between 2026-12-08 00:52 UTC (when this PR still listed the apply as pending) and 2026-12-10. The actor and the authorization are not recorded: `schema_migrations` has no actor or timestamp column, and no engineering session or PR records the apply. Each environment recorded it as one statement holding the whole file, unlike the CLI-split statements of earlier versions, which points to a Management API, SQL editor or MCP apply rather than the Git integration. Owner action: record who applied it and under which authorization.

**Defect 1 persists, or Stripe has stopped delivering.** With the fenced functions present, any delivery that passed signature and environment checks would have inserted an inbox row. None has. Either every delivery since the apply still fails at `401` (secret) or `503 provider_environment_mismatch`, or Stripe disabled `we_1UDIwn...` on 2026-12-09 and has sent nothing since.

Repository reconciliation: merging this PR adds the identical file. The Git-linked production project already records version `20261206120000`, so the integration must skip it; confirm in the Supabase branch log after the merge that no statement ran. `supabase/migration-checksums.sha256` and `supabase/test/migration-checksums.test.mjs` pin the file to the hosted checksum so it cannot change before or after the merge. Any correction is a new forward migration.

## CURRENT: diagnosis (evidence collected 2026-12-06)

Two independent defects sit in series. Both must be cleared before any delivery succeeds.

### Defect 1: every live delivery is rejected before durable storage

| Evidence                                                      | Result                                                                    |
| ------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Production `provider_webhook_inbox` row count (read-only SQL) | 0, ever                                                                   |
| Production Supabase gateway logs, last 24 h                   | no `POST /rest/v1/provider_webhook_inbox`, no `*_provider_webhook_v2` RPC |
| Unsigned `POST /v1/webhooks/stripe` to production             | `401 invalid_webhook "Missing Stripe-Signature header"`                   |
| `GET https://api.neptlium.com/v1/health`                      | `build_id 4ff9b49c...`, `stripe: configured_webhook_evidence_only`        |

In build `4ff9b49c` the handler checks, in order: storage configured, `STRIPE_WEBHOOK_SECRET` present,
signature, then `STRIPE_WEBHOOK_ENVIRONMENT` equal to the event's mode, and only then inserts into the
inbox. The unsigned probe proves the first two pass. A delivery that passed the signature and environment
checks would have created an inbox row even with Defect 2. None exists, so each delivery fails at one of:

- `401 invalid_webhook "Stripe webhook signature verification failed"`: the production
  `STRIPE_WEBHOOK_SECRET` is not the signing secret of `we_1UDIwn...` (for example the secret of the
  thin destination or of a deleted endpoint), or
- `503 provider_environment_mismatch`: `STRIPE_WEBHOOK_ENVIRONMENT` is unset or `test`.

Which one is visible in the response body of any failed attempt (Stripe Dashboard > Workbench >
Webhooks > `we_1UDIwn...` > an event > delivery attempt). Vercel runtime logs show the same status
codes. Neither source is readable from the engineering session (no Stripe or Vercel credential).

### Defect 2: deployed API and production schema disagree

`4ff9b49c` and `main` call `claim/finish/fail/renew_provider_webhook_v2` and
`due_provider_webhooks_v2`. No migration on `main` defines them; they arrive only with
`20261206120000_fenced_provider_webhooks_and_nxn_membership.sql` (PR #225). Production has only the
legacy functions. Reproduced locally (negative control, deployed build on a schema at
`20261202090000`): a correctly signed event is stored as `received`, then every delivery returns
`503 webhook_inbox_unavailable` and the row never progresses.

`/v1/health` reports `governed_financial_storage: ready` in this state. The readiness probe does not
cover the fenced RPC contract (follow-up).

## Acceptance evidence (isolated local Supabase, full migration chain, 52 migrations)

Harness: `bash supabase/test/stripe-webhook-acceptance/run.sh <apps/api dist> <plan> <build id>`. It
drives the real Vercel entrypoint (`stripeServerlessHandler`) over HTTP with raw bytes, synthetic
per-run secrets and synthetic customers. It refuses non-local Supabase URLs.

| Build                               | Schema                              | Result                                     | Evidence digest (sha256 of the JSON report)                        |
| ----------------------------------- | ----------------------------------- | ------------------------------------------ | ------------------------------------------------------------------ |
| `4ff9b49c` (deployed)               | `20261202090000` (production today) | stored then 503 forever (negative control) | n/a                                                                |
| `4ff9b49c` (deployed)               | `+ 20261206120000`                  | 28/28 PASS                                 | `706ead8fa09ab7a8a1f694096a50f0d6015e3118d6d99f7c0c04af84179f9893` |
| `cada5c16` (#225 on current `main`) | `+ 20261206120000`                  | 28/28 PASS                                 | `c95ed2489bb1f118f7952cfafdba7733daea6798ff0be9b561947ec3a5940123` |

Covered: raw-body byte exactness, missing/foreign/stale/tampered signatures (401, nothing stored),
endpoint-specific secret, live/test environment binding (503, nothing stored), storage outage
(non-2xx, nothing stored), durable row before any 2xx, fenced transactional entitlement from a
server binding, idempotent redelivery (200 duplicate, one row), same id with different bytes (409,
stored payload unchanged), cross-owner Checkout (no entitlement, row kept as failed), unbound Checkout
(no fulfilment, row kept), retry recovery after a transient failure, and out-of-order events not
regressing state. A 2xx is returned only when the event is durably stored and either processed or
already terminal.

Not covered here: Vercel's runtime in front of the handler, real Stripe signatures, and the thin route
end to end (unit tests only). Dev was at 50 migrations on 2026-12-06 and records all 52 on 2026-12-10.

## Earliest safe recovery

The deployed build `4ff9b49c` is compatible with the migrated schema (28/28). Recovery therefore does
not depend on an API release:

1. **Diagnose (human, Stripe Dashboard, read-only):** read one failed attempt's response body. Record
   `401 signature` or `503 provider_environment_mismatch`.
2. **Migrate production: DONE out-of-band before 2026-12-10 (see status above); do not re-run.** Original plan: apply `20261206120000`. Production is Git-linked,
   so merging #225 applies it; that also requires the API release below in the same window. Applying
   the reviewed file through the Supabase migration path without merging keeps `4ff9b49c` serving and
   records the same version, so the later merge skips it.
3. **Fix configuration (authorization required, Vercel production):** set `STRIPE_WEBHOOK_SECRET` to
   the signing secret of `we_1UDIwn...` and `STRIPE_WEBHOOK_ENVIRONMENT=live`. Record the previous
   values' fingerprints (not values) for rollback. Redeploy the current production build so the
   function reads them.
4. **Verify:** watch the next automatic Stripe retry (or resend one event, below). Expect HTTP 2xx in the attempt log and a `processed` (or explained `failed`)
   inbox row: `select provider_event_id, processing_state, last_error_code from
provider_webhook_inbox where provider='stripe' order by received_at desc limit 20;`
5. **Reconcile** missed events (below).

Order: migration before configuration. Reversed, events are stored and then fail with Defect 2 until
the migration lands; they remain recoverable but keep failing in Stripe's log.

Stripe's disable date has passed. If the endpoint is disabled, re-enable it in the Dashboard only after step 3 and an owner-approved verification window. Events stay
retrievable and resendable for 30 days (window start 2026-11-30, so before 2026-12-30).

Known limitation of `4ff9b49c`: Checkout `metadata.plan` must be `pro` or `elite`; NXN plans return
422 and dead-letter after 8 attempts without activating anything. With no production binding, no
Checkout can activate under either build.

## Missed-event reconciliation

`scripts/stripe-missed-event-reconciliation.mjs`, run from an authorized operator shell with
`STRIPE_RECONCILE_KEY` (live restricted key), `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`:

1. `plan` (read-only): lists live events of the four subscribed types since
   `2026-11-30T00:00:00Z` and compares each with the inbox. Actions: `resend`, `none_processed`,
   `await_stripe_retry_or_resend`, `operator_review_dead_letter`.
2. `describe evt_...` (read-only): for the outstanding `checkout.session.completed`, retrieves the
   current Checkout Session and returns payment status, amount, customer, subscription,
   `metadata.user_id`/`client_reference_id`, price lookup keys, whether that profile exists, its
   subscription row and inbox state. It never fulfils.
3. `resend --endpoint we_1UDIwn... --confirm we_1UDIwn...` (authorization required): asks Stripe to
   redeliver each unprocessed event, the request the Stripe CLI makes for `stripe events resend`.
   Redeliveries are signed by Stripe and pass the normal handler; duplicates are answered 200 and
   never reprocessed.
4. Re-run `plan` until every event is `processed` or an explained `dead_letter`.

Checkout obligation: activation requires `payment_status=paid`, a complete session, an active Stripe
subscription, a profile matching `metadata.user_id`, and a binding created by a reviewed provisioning
workflow. No such workflow exists yet, so the event will fail closed (row kept, retried, then
dead-lettered). Fulfilment is a separate, explicitly authorized operator decision.

## Release package (one exact SHA)

- Commit: the PR #225 head recorded in the PR description. `git diff cada5c16 <head> -- apps/api
supabase/migrations` must be empty for the evidence above to apply to it.
- Migration: `20261206120000_fenced_provider_webhooks_and_nxn_membership.sql`.
- API: Vercel deployment of `apps/api` built from that commit.
- Production configuration (names only): `STRIPE_WEBHOOK_SECRET` (we_1UDIwn signing secret),
  `STRIPE_WEBHOOK_ENVIRONMENT=live`, existing `SUPABASE_URL` and server key. For the thin cutover:
  `STRIPE_THIN_WEBHOOK_SECRET`, `STRIPE_EVENTS_READ_KEY`.
- Rollback: redeploy `4ff9b49c` (proven compatible with the migrated schema). The migration is
  forward-only; to stop processing, revoke `execute` on `claim_provider_webhook_v2` from
  `service_role` in a reviewed forward migration (deliveries then fail closed and are retried).
  Restore prior configuration from the recorded fingerprints.

## Stripe thin-event cutover (after the release)

The 24-event thin destination currently targets `/v1/webhooks/stripe` and fails there with a
different signing secret. Until cutover, disable it or leave it failing (it is a separate
destination and does not count against `we_1UDIwn...`). Cutover: set `STRIPE_THIN_WEBHOOK_SECRET`
(that destination's secret) and `STRIPE_EVENTS_READ_KEY` (read Events v2), deploy, then repoint the
destination to `/v1/webhooks/stripe/thin`. Thin events are evidence only and never change
subscription state.

## Provider observation and reconciliation runtime

| Module | Runtime entry | State |
| --- | --- | --- |
| Stripe snapshot ingress (`stripe-serverless.ts`) | `/v1/webhooks/stripe` | Wired; evidence and fenced subscription state only |
| Stripe thin ingress (`stripe-thin-ingress.ts`) | `/v1/webhooks/stripe/thin` | Wired by this PR; evidence only |
| Alchemy inbox consumer (`alchemy-inbox-consumer.ts`) | `/internal/jobs/alchemy-recovery` cron | Wired by this PR; runs only with `CRON_SECRET`, `ENABLE_ALCHEMY_OBSERVATION_RECOVERY=true` and `VERCEL_ENV=production` |
| `reconciliation.ts`, `workers.ts`, `webhook-completion.ts`, `withdrawal-lifecycle.ts`, `allocation-execution.ts`, `treasury.ts`, `provider-capability-assessment.ts`, `execution/*`, `payments/*` | None (tests only) | Not wired. Wiring any of them is a separate reviewed change; execution modules stay unwired while financial execution is disabled |

Stripe recovery needs none of the unwired modules. `scripts/stripe-missed-event-reconciliation.mjs` is the only reconciliation path for missed Stripe events.
