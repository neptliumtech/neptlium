# Stripe snapshot webhook incident (from 2026-11-30): recovery and release package

Endpoint: `we_1UDIwnGGERAhU93mz9TxukUq` -> `https://api.neptlium.com/v1/webhooks/stripe` (live).
The provider notice reported 654 failed attempts and gave **2026-12-09 22:45:30 UTC** as the disablement deadline. Stripe reported the endpoint enabled on December 7. Confirm the deadline in Workbench before relying on it.
Related: [provider webhook fencing runbook](provider-webhook-fencing.md), PR #225.

## Current diagnosis and evidence

| Read-only check, December 7, 2026 | Result |
| --- | --- |
| Stripe endpoint record | Live, enabled, `https://api.neptlium.com/v1/webhooks/stripe`, four subscribed snapshot event types |
| Production API, Vercel | `dpl_6f6DNy7AuhqHb4ACqbYsmt3yAWiq` at `4ff9b49c9bb735b52dcc44af194f6190d0fe2d45` |
| Production Supabase catalog | Latest migration `20261202090000`, five required v2 RPCs absent, zero live Stripe inbox rows |
| Stripe Events read-only reconciliation | One live `checkout.session.completed` since November 30 across the four subscribed types. Stripe reported one pending webhook. Production inbox lookup found no live Stripe rows. The pending count is account-wide and does not identify the failed destination. |
| Hosted Dev catalog | Latest migration `20261021200000`, five required v2 RPCs absent |
| Stripe failed delivery response | BLOCKED. The connected Stripe API returned endpoint configuration and exposes no delivery-attempt response operation. The Vercel 45-minute runtime query produced no matching output. |

The historical unsigned probe returned `401 invalid_webhook` with “Missing Stripe-Signature header.”
It reached the header guard. By execution order, storage and signing-secret configuration were
present for that request. The response establishes neither the correctness of those values nor
signature verification, database connectivity or downstream processing.

| Actual attempt evidence | Operator diagnosis |
| --- | --- |
| `401 invalid_webhook` with a signature error | Compare endpoint identity, signing-secret provenance, raw bytes and timestamp tolerance. A 401 alone is insufficient to choose rotation. |
| `503 provider_environment_mismatch` | Compare the signed event mode, destination mode and Vercel runtime environment value. |
| `503 webhook_inbox_unavailable`, no inbox row | Check authorized storage access, target project, insert error and gateway evidence. |
| `503 webhook_inbox_unavailable`, row remains `received` | Check the fenced RPC catalog and PostgREST visibility. The deployed build calls v2 RPCs and Production is missing them. |
| Verified row with `failed` or `dead_letter` | Review the row's error code and disposition, verified ownership, binding and downstream processing. Retries depend on inbox state and retry policy. |

An empty inbox does not identify the actual delivery failure. Capture a real failed attempt's UTC
timestamp, endpoint, HTTP status and redacted error code or body in Stripe Workbench. Pair it with
any retained Vercel or Supabase evidence by UTC and request ID. Avoid capturing authorization headers,
signatures, secrets or customer details. A response from a different destination does not diagnose
this endpoint.

The schema incompatibility is independently established. Both the deployed API and current main call
`claim/finish/fail/renew_provider_webhook_v2` and `due_provider_webhooks_v2`. The reviewed migration
`20261206120000_fenced_provider_webhooks_and_nxn_membership.sql` introduces that contract. With the
pre-migration catalog, a correctly signed event can reach durable storage and still return
`503 webhook_inbox_unavailable`. The general health probe does not cover the fenced RPC contract.

## Acceptance evidence

### Inherited full migration chain evidence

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

Not covered here: Vercel's runtime in front of the handler, real Stripe signatures, the thin route
end to end (unit tests only), and Dev (hibernated; reachable again after a wake request, still at 50
migrations, not migrated).

### December 7 rerun

The disposable PostgreSQL 17 and PostgREST 14.14 stack used the tracked production-catalog fixture and unchanged migration. No hosted Dev or Production data was used.

| Verification | Result |
| --- | --- |
| Reconciled API and migrations vs original PR #225 | No diff in `apps/api` or `supabase/migrations` |
| Tracked SQL fencing assertions | PASS |
| Reconciled PR #225 API, signed snapshot harness, `premium` binding | 28/28 PASS |
| Deployed exact API with pre-migration schema, one correctly signed snapshot | PASS negative control. Durable `received` row and 503 `webhook_inbox_unavailable`. |
| Deployed exact API with reviewed migration, signed snapshot harness, `pro` binding | 28/28 PASS |
| Read-only plan and single-event resend guard, in an offline fixture | PASS. Rejected missing, test-mode, processed and dead-letter event IDs. |
| Hosted Dev migration and signed deployment test | BLOCKED. Hosted Dev still trails Production and needs an approved forward migration sequence and isolated test bindings. |

## Production recovery approval

1. **Diagnose first.** The incident owner supplies the redacted response from one real failed live snapshot attempt. Record the status, error code, time and destination. Determine which environment or secret change is justified before requesting it.
2. **Authorize the reviewed migration separately.** Record the exact migration SHA-256, production backup or recovery point, migration version, approved operator and window. A merge is coupled to Production through Git and requires separate authorization. The exact deployed API can run with the migrated contract in isolation, which allows the migration and any new API release to remain separate operations. After migration, verify the five RPCs, restricted grants, and PostgREST visibility before any redelivery.
3. **Authorize configuration and redeployment only when warranted.** Verify `STRIPE_WEBHOOK_ENVIRONMENT` is `live` and identify the secret associated with this snapshot endpoint in the approved secret store. Record version references or fingerprints only. Approve any necessary production configuration change, secret rotation or redeployment explicitly. Preserve API rollback target `dpl_6f6DNy7AuhqHb4ACqbYsmt3yAWiq` at `4ff9b49c9bb735b52dcc44af194f6190d0fe2d45`. Restore a known-good configuration via secret-store versions if rollback is needed.
4. **Observe an automatic retry first.** Confirm provider response and the inbox row's durable state. Where no automatic retry is available, ask the owner to authorize one event ID and allow the operator to authorize re-enabling the endpoint if Stripe disables it.
5. **Reconcile after the canary.** Approve the event IDs and sending window. Review bindings and dispositions before expanding recovery. Stop on wrong environment, missing RPC, divergent payload, binding or ownership mismatch, unexpected entitlement change or repeated failure.

Stripe's Events API retains events for 30 days. Manual resend tooling and automatic retry use different windows. Record the oldest unresolved event and validate its current resend option in Stripe before the window closes. The existing deployed build expects legacy Checkout plan labels `pro` and `elite`; keep NXN purchase and entitlement activation separately gated.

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
3. `resend --event evt_... --endpoint we_1UDIwnGGERAhU93mz9TxukUq --confirm we_1UDIwnGGERAhU93mz9TxukUq` (authorization required) asks Stripe to redeliver exactly one currently eligible event. Verify the resulting attempt and inbox state before approving the next event.
4. Re-run `plan` until every event is `processed` or an explained `dead_letter`.

The only listed event was created on December 5 at 14:57:23 UTC. Both the event snapshot and the
current Checkout Session report `complete`, `mode=payment`, `unpaid`, with neither a subscription
nor customer-ownership metadata. Classify it as an unresolved delivery for a non-subscription
payment. Expected handler disposition after verified delivery is `ignored` with
`stripe_capital_funding_not_enabled`. Any operator-authorized redelivery is for durable evidence
only. Do not provision a binding, credit funds or grant an entitlement from this event.

Subscription activation separately requires a verified paid subscription Checkout, account ownership
and a server-provisioned binding. Fulfilment and feature activation require separate authorization.

## Release package and rollback

- Original PR #225 head `2cd06284e337b14cc452a346d53e1eb6bcefb174`, reconciled against main `0337dea89a5a21f78c5b2026dcf05d500e016eb4`. The follow-up records only incident operations and reconciliation command changes. The exact follow-up revision and evidence accompany the independent review.
- Migration `20261206120000_fenced_provider_webhooks_and_nxn_membership.sql`, SHA-256 `d79a76860a84e91489296f0adffdb276783492d20a689bbd5d8e33af63c790f9`.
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
