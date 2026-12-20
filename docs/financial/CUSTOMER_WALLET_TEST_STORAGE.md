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
  Both identity locks compare the native `auth.users.id` UUID primary key to
  a guarded conversion of the canonical lowercase Supabase subject. Malformed
  or noncanonical subject mappings cannot alias another auth user or cause an
  invalid UUID conversion. The locked principal, subject and user are unchanged.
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
wait, concurrent consumption, and subject revocation. A separate composed disposable fixture injects the same RPC adapter into the
EIP-191 ownership caller and invokes the actual migrated functions as service_role.
It verifies wrong-signer and revoked-attestation denial before consume, exact proof
digest and replay, and a lost response after commit without blind retry. The fixture
uses synthetic provider attestation and an in-process RPC transport, not actual Privy
or hosted PostgREST. These fixtures do not establish hosted Dev privileges or provider
readiness.

The [identity foundation migration](../../supabase/migrations/20260825051902_identity_principal_provider_subject_foundation.sql)
makes each provider/subject pair unique and permits one active subject per
principal and provider. It backfills Supabase subjects from `auth.users` and
references the canonical principal with a foreign key. The
[PostgreSQL fixture](../../supabase/test/customer-wallet-test-ownership/run.sql)
applies that migration before the wallet migration. It tests the three fixture
roles and confirms contention through PostgreSQL's blocking PID information.
After the concurrency tests, the disposable fixture seeds 5,000 synthetic users,
analyzes the actual tables, and extracts both identity-lock statements directly
from the migrated functions for `EXPLAIN ANALYZE` without planner overrides. It
requires the UUID primary-key lookup and rejects sequential scans of the growing
identity tables, then exercises malformed/noncanonical denial and canonical
issue, consume and replay. These are candidate regression assertions, not a
hosted provider or deployment benchmark.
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

This consolidated candidate recovers the #300 ownership foundation, #302 read-only
Privy observation, #304 customer-only quorum evidence, this proof store and an
unmounted adapter. None of the predecessor reviews substitute for independent
acceptance of this exact combined candidate. No provider object is provisioned by this SQL. Stripe #295 and
#298 remain downstream and must verify a distinct, authorized destination and
signed fulfillment plus blockchain evidence; test status alone cannot settle.

## Proposed local integration bridge (not mounted or deployed)

The candidate-only
[service RPC adapter](../../apps/api/src/customer-wallet-test-ownership-store.ts)
maps the existing #300 store interface to the exact #306 functions. It requires
explicit TEST configuration, the exact canonical Dev Supabase origin, a
modern server-only secret key and an injected server transport. Runtime
assembly must still verify deployment identity, credential roles and hosted
migration state. It normalizes
PostgreSQL timestamps to the millisecond UTC signed-message format, rejects
malformed or ambiguous rows and results, and acknowledges BOUND only on the
exact successful RPC result. An ambiguous transport failure does not certify
commit and must not trigger blind retry. No browser access or new table is
created by the adapter.
The server response is read incrementally with a 32,768-byte limit and fatal
UTF-8 decoding. Excess bytes or an interrupted/malformed response are denied
before a result can be accepted; cancellation does not certify a commit.

The candidate-only
[Privy evidence coordinator](../../apps/api/src/privy-customer-binding-evidence.ts)
requires the existing active identity resolver and one exact server-owned
verified binding (principal, Supabase subject, development app, Privy user DID,
wallet/address, owner quorum and expected policy IDs). There is no implemented
store for this binding; it is complementary to the challenge/proof table, not
a claim that the challenge table supplies it. The coordinator uses #302 and
#304 on the same read-only credential and wallet response, and rechecks the
active identity and binding after observations. It cannot produce the #300
customer-can-sign attestation or authorize funding, signatures or ledger
activity. The user lookup now also verifies one exact Supabase custom-auth
link and a unique directly linked Privy Ethereum embedded wallet matching
the bound wallet ID and address. Both the embedded connector and explicit
customer signing ability are required; imported, delegated, external, smart,
cross-app, nullable-ID and ambiguous links fail closed. An unrelated connected
external wallet does not alter the approved selection. Explicitly frozen users
are rejected. The provider signing hint is not an independently verified
signing capability or a substitute for the EIP-191 challenge.
In particular, omitted automations and nested-quorum state fail closed in both
the standalone quorum validator and the composition, because absence is not
presently proven by an exact Dev response contract. Synthetic fixtures use
explicit empty lists; the real provider may omit optional fields, which must be
resolved under reviewed provider-specific evidence before mounting. The exported
observation snapshots one credential/principal/binding before asynchronous reads
and caps each provider response at 256 KiB before decoding and JSON parsing.

These bridge source files and tests are a source-only integration proposal. Before
admission, obtain independent acceptance of the consolidated candidate, implement an exact
durable binding/revocation contract in existing Supabase authority, verify
actual Dev-only project and app configuration, app-scoped responses, customer
control, consent/recovery and policy contents, and execute separately authorized
Dev-only runtime tests. An isolated test or proof record is not financial
authority or Stripe destination eligibility.
