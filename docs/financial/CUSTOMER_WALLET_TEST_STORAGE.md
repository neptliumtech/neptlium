# NPT-WALLET-001B — durable TEST ownership evidence candidate

This Dev-only schema is the storage boundary intended for the customer wallet
ownership foundation (PR #300). It is **not** a wallet provisioning service,
custody registry, funding destination, deposit route, payment or ledger authority.
It does not establish that a Privy wallet exists or that Stripe supports the
asset/network combination. There is no HTTP route or runtime flag in this package.

## Authority and storage contract

- The trusted API first verifies the Supabase Auth subject with the existing
  identity principal resolver and independently verifies the provider wallet,
  ownership policy and EIP-191 customer signature. Never call the consume RPC on
  a browser claim, provider status alone or unsigned payload.
- `issue_customer_wallet_test_challenge` creates the exact five-minute challenge
  only for an active immutable principal, active Supabase subject and existing
  auth user. The subject digest is checked against the stored mapping; raw
  auth subject, signatures and provider secrets are not written to this schema.
  If the uniqueness check waits past expiry, the tentative insert rolls back.
- `find_customer_wallet_test_challenge` is an internal, service-only read.
  The API must compare the complete result to fresh provider/identity evidence.
  The eventual adapter must normalize database timestamps to ISO UTC millisecond
  strings before recreating the signed message; it must reject malformed results.
- `consume_customer_wallet_test_challenge` locks the challenge and active identity
  rows, compares the exact stored fields, checks expiry against database time,
  then journals one proof and consumes the challenge in the same transaction.
  Address and provider wallet identity are unique within TEST scope. A concurrent
  uniqueness rejection cannot create an additional proof or consume that challenge.
  If expiry passes while waiting on uniqueness, both writes roll back.
- Only Base Sepolia (84532), TEST, lower-case, nonzero EVM addresses are admitted.
  All browser roles and the service role are denied direct table privileges; only
  the server role has execute on the three explicitly scoped RPCs. There is no
  browser-facing route. Proof rows are insert-only through this boundary, with no
  update/delete RPC. A database owner remains a privileged administrator.
- `BOUND` means the proof and consumption writes succeeded within the current
  transaction. The adapter must wait for successful commit before acknowledging
  durable TEST evidence. Funding, signing, transfers, Stripe sessions, and balance
  credits each require separate authorization. A separate
  reviewed provider binding/revocation and funding admission contract must verify
  current ownership, legal eligibility, consent and supported network before use.

## Deployment and verification

The forward SQL file resides only in `supabase/dev-migrations/`. It is not in the
canonical migration stream. The isolated PGlite fixture runs the existing identity
foundation migration and exercises issue/consume, cross-owner and exact-record
denial, expiry, revocation, uniqueness and role permissions. It is a disposable
database. Combined-main CI also runs the actual Dev migration in disposable
PostgreSQL 17 and uses separate backend sessions to test expiry after a uniqueness
wait, concurrent consumption, and subject revocation. These fixtures cover
database behavior only and do not establish hosted Dev privileges or provider
readiness.

The [identity foundation migration](../../supabase/migrations/20260825051902_identity_principal_provider_subject_foundation.sql)
makes each provider/subject pair unique and permits one active subject per
principal and provider. It backfills Supabase subjects from `auth.users` and
references the canonical principal with a foreign key. The
[PostgreSQL fixture](../../supabase/test/customer-wallet-test-ownership/run.sql)
applies that migration before the wallet migration. It tests the three fixture
roles and confirms contention through PostgreSQL's blocking PID information.
The [CI workflow](../../.github/workflows/ci.yml) invokes the fixture directly
against a disposable service. The [API test entrypoint](../../apps/api/package.json)
builds the API and runs `test/*.mjs` with PGlite pinned as a development dependency.
The [Supabase migration guidance](../../supabase/README.md) governs the tracked
canonical history. Wallet TEST SQL is applied explicitly in these fixtures.

A read-only Dev catalog check found the principal and subject tables and no
wallet TEST tables or RPCs. The audit role `postgres` had `SELECT` and
`UPDATE` privileges on `auth.users`. The browser and service roles checked
lacked those grants. Candidate function ownership, access privileges, and API
schema exposure remain unverified until separately authorized deployment.

No hosted migration or runtime deployment is enabled by this candidate. Before
any remote application: independently review the actual SQL and exact commit,
confirm the Dev project identity, backup and rollback plan, inspect existing
objects/grants, obtain explicit migration authorization, and verify the isolated
multi-connection results before wiring the adapter. Keep production
untouched. If an isolated migration fails, its transaction must roll back; do
not drop evidence or rewrite a previously applied migration. An accepted forward
correction or reviewed Dev-only restoration is required for subsequent repair.

The next integration milestone combines accepted #300 ownership, #302 read-only
Privy observation, #304 customer-only quorum evidence, this proof store and a
reviewed adapter. No provider object is provisioned by this SQL. Stripe #295 and
#298 remain downstream and must verify a distinct, authorized destination and
signed fulfillment plus blockchain evidence; test status alone cannot settle.
