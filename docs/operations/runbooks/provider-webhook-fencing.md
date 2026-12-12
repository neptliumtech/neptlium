# Provider webhook fencing and NXN membership plans: Dev-first runbook

Migration: `supabase/migrations/20261206120000_fenced_provider_webhooks_and_nxn_membership.sql`
Database test: `supabase/test/provider-webhook-fencing/run.sql` (CI job `validate-provider-webhook-fencing`)
Source proposal: `docs/engineering/proposals/gate-01b/webhook-fencing.sql`
Incident recovery and release package: [stripe-webhook-incident-2026-12.md](stripe-webhook-incident-2026-12.md)
Signed handler acceptance: `bash supabase/test/stripe-webhook-acceptance/run.sh`

## CURRENT

- Production (`udghxwlhztwxvkjaefjh`, read-only check 2026-12-06): 51 migrations, latest `20261202090000`. No `*_provider_webhook_v2` functions, no `stripe_subscription_bindings`, no `provider_observation_evidence_v2`. `provider_webhook_inbox` is empty and `public.subscriptions` has 0 rows. `subscription_plan` is `free, pro, elite`.
- Both the deployed API build (`4ff9b49c`) and `main` call only the v2 functions. Until this migration is applied, no Stripe or Alchemy delivery can be processed; ingress fails closed with 503 and the provider retries. No runtime caller of the legacy `claim/complete/fail_provider_webhook` functions exists in either build.
- Dev (`ntbaoylcrwkowqqvzkno`) has no Git link and is still at 50 migrations (it also lacks `20261202090000`).

## What the migration does

1. Adds NXN-COM-001 values `premium`, `private`, `signature`, `institutional` to `subscription_plan`. `free` remains the stored value for Essential. `pro`/`elite` remain for historical rows; new Stripe Checkout activations accept only NXN paid plans.
2. Adds the `stripe_v2` inbox namespace for thin (v2) Stripe events.
3. Adds lease tokens, server-owned `stripe_subscription_bindings` (no backfill; an unbound event fails closed) and append-only `provider_observation_evidence_v2`.
4. Creates fenced `claim/renew/finish/fail/due_provider_webhooks_v2` and `due_scoped_provider_webhooks_v2` (service_role only), then revokes service_role execution of the legacy unfenced functions.
5. `finish_provider_webhook_v2` enforces per-provider dispositions: Stripe snapshot events may update a bound subscription or be ignored; `stripe_v2` thin events and Alchemy observations are evidence only. No path writes ledger, balance, capital or investment state.

## Merge hazard

Production is linked to Git `main` and applies migrations on merge (observed with #219). Merging this PR therefore applies it to production. That requires separate production migration authorization and a coordinated API release. Do not merge before the Dev steps below have been executed and recorded.

## Dev-first procedure (requires authorization to migrate Dev)

1. Apply `20261202090000` to Dev first if Dev is still at 50 migrations (see `legacy-browser-authority-containment.md`), then apply this migration. Record the exact migration versions returned by `select version from supabase_migrations.schema_migrations order by version desc limit 3`.
2. Run the assertion suite against Dev in a rolled-back transaction (it seeds a synthetic member and always rolls back):
   `psql "$DEV_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f supabase/test/provider-webhook-fencing/assertions.sql`
   Expected last line: `provider webhook fencing assertions: PASS`.
3. Read-only verification:
   ```sql
   select p.oid::regprocedure, has_function_privilege('anon',p.oid,'execute') anon,
          has_function_privilege('authenticated',p.oid,'execute') auth,
          has_function_privilege('service_role',p.oid,'execute') svc
   from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and proname like '%provider_webhook%' order by 1;
   ```
   Expected: browser roles `false` everywhere, service_role `true` only for the six v2 functions.
4. Point a Stripe **test-mode** snapshot destination and a test-mode thin destination at a Dev-bound API Preview (`/v1/webhooks/stripe` and `/v1/webhooks/stripe/thin`, with their own `STRIPE_WEBHOOK_SECRET` / `STRIPE_THIN_WEBHOOK_SECRET`, `STRIPE_WEBHOOK_ENVIRONMENT=test`). Send test events and confirm inbox rows reach `processed` with the expected `disposition_reason`. This requires separate provider-configuration authorization.

## Production procedure (separate authorization)

1. Merge (applies the migration) in the same release window as an API deployment from the same commit.
2. Repeat step 3 above against production (read-only).
3. Re-point the existing live thin destination from `/v1/webhooks/stripe` to `/v1/webhooks/stripe/thin` and set `STRIPE_THIN_WEBHOOK_SECRET` and `STRIPE_EVENTS_READ_KEY` in production. Until then its deliveries are rejected by the snapshot handler (different signing secret).
4. Create subscription bindings only through a reviewed billing provisioning workflow. Never infer them from customer IDs or metadata.

## Rollback and recovery

- Forward-only. Do not delete applied migration history.
- If the v2 path must be disabled urgently: `grant execute` on the four legacy functions back to `service_role` is NOT a rollback (no deployed caller uses them). Instead stop processing by revoking `execute` on `claim_provider_webhook_v2` from `service_role` in a reviewed forward migration. Deliveries then fail closed with 503 and Stripe retries for up to three days; inbox rows are preserved.
- Stuck work: rows in `processing` with an expired lease are reclaimable by the next delivery or the scoped recovery job. Dead letters (`dead_letter`, after 8 attempts) need an operator decision; never edit inbox rows by hand to mark them processed.
- Enum values cannot be removed. They are inert until a binding or event uses them.
