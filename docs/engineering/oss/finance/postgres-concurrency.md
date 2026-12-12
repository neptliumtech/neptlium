# NEP-OSS-006 — Disposable PostgreSQL concurrency and recovery evidence

**Scope:** source-only, synthetic finance assurance; no production migration or customer payment. Baseline: `neptliumtech/neptlium:main` @ `02d35f41e437ede4855d4f27ed10f21bae5e4d39`. The authoritative [ledger architecture](../../../financial/LEDGER_AND_RECONCILIATION.md) remains unchanged.

## What is actually exercised

A separate GitHub-hosted `ubuntu-24.04` runner starts PostgreSQL 17 as a disposable service. `scripts/oss/finance/postgres_concurrency_lab.py` connects **only to localhost** with the known, synthetic fixture password and creates a new database named for its CI run ID. It applies the repository's **unreleased** `gate-01b/fixture.sql` and `gate-01b/ledger-hardening.sql` to that disposable database, never to Supabase. An explicit opt-in flag and GitHub Actions identity are required; the script rejects external database URL configuration. The temporary database is force-dropped after the tests.

The experiment asserts: (1) two simultaneous sessions posting the same economic source reference produce one committed journal and exactly two postings; (2) cross-owner and cross-network attempts fail; (3) fractional and unbalanced postings fail; (4) unrelated-owner reversal requests fail; (5) a transaction explicitly rolled back leaves no additional journals/postings; (6) a committed journal's large integer legs conserve value exactly.

**Assurance limits:** This is a proposed-SQL property test, **not** a test of financial storage deployed in Dev or production. It does not measure multi-region replication, exact provider settlement, recovery after machine failure, failure of an external webhook, ledger availability under race conditions across different source references, or actual reconciliation. It cannot authorize applying the SQL proposal or making real transactions. A passing run must be tied to the exact PR-head SHA and reviewed against source and logs.

## Running and removal

Run only in an ephemeral GitHub Actions test context with its supplied isolated PostgreSQL service. Do not set `DATABASE_URL` to Neptlium or any shared environment. To remove, close/revert this PR: there are no enduring services, secrets or database objects. No installed database extension or new production dependency is introduced.

## Review checklist

- Verify exact SHA and inspect job `oss-postgres-concurrency-recovery`.
- Independently inspect the source, especially whether the second session really contends for a unique source ID and commits nothing.
- Verify failures are expected **for their intended reasons**, not merely any SQL syntax/connection error.
- Confirm the SQL proposals are not added to `supabase/migrations`.
- Distinguish SQL proposal tests from the approved canonical current ledger and the earlier PGlite fixture suite in [PR #272](https://github.com/neptliumtech/neptlium/pull/272).
- Keep acceptance **BLOCKED** until the evidence is independently reviewed, required gates pass, and human governance accepts.

**Status:** NOT CERTIFIED; automation execution and independent review required before any acceptance.
