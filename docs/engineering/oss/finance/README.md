# NEP-OSS-006 — Disposable financial-invariant laboratory

**Status:** proposed, synthetic-only experiment. **Canonical baseline:** `neptliumtech/neptlium:main` at `02d35f41e437ede4855d4f27ed10f21bae5e4d39`. **No production permissions or financial execution.**

## Source authority and scope

The current [ledger contract](../../../financial/LEDGER_AND_RECONCILIATION.md) and [canonical balance contract](../../../financial/CANONICAL_BALANCES.md) preserve PostgreSQL/Supabase as Neptlium's canonical financial source of truth. The source in `docs/engineering/proposals/gate-01b/ledger-hardening.sql` is **proposed/unapplied**, not production policy. The existing `apps/api/test/gate01b-database-proposals.test.mjs` has explicit isolation and opt-in controls. This stage adds a **separate, narrow set of negative tests** for repeated economic events, cross-account ownership, network consistency, precision, balancing and reversal ownership.

The new test file `apps/api/test/oss-financial-invariant-lab.test.mjs` creates an in-memory PGlite instance with the canonical existing `gate-01b/fixture.sql` plus `ledger-hardening.sql`. The fixtures use manufactured UUIDs and amounts; the tests do not connect to the Supabase API, Stripe, Alchemy, production databases or money-moving providers. All database objects are discarded after the job.

## Required assurance properties

1. Duplicate economic event IDs fail rather than duplicating postings.
2. Posting to another owner's account fails without a partial journal.
3. Transfers crossing networks fail, even with equal amounts.
4. Unbalanced and fractional/exponential amounts fail, including ambiguous numeric formats.
5. Large integer units survive posting and aggregation without floating point loss.
6. A reversal must not cite a journal belonging to a different owner.

The current tests **do not** establish that a reversal is a full economic inverse; that requires a distinct approved invariant and canonical reversal contract. They also do not demonstrate actual provider settlement, concurrent multi-node posting, migrations applied to production or regulatory compliance.

## Execution

Exact CI target: `.github/workflows/oss-financial-invariant-lab.yml`, read-only permissions, GitHub-hosted ephemeral runner, exact PR head checkout, locked pnpm dependencies. The test is **opt-in** and only runs when `NEPTLIUM_OSS_ALLOW_DISPOSABLE_FIN_SQL=1` is set by the isolated workflow. Without it, the test cases are skipped; skipped results must never count as assurance PASS.

```sh
NEPTLIUM_OSS_ALLOW_DISPOSABLE_FIN_SQL=1 pnpm --filter @neptlium/api exec node --test test/oss-financial-invariant-lab.test.mjs
```

No new migration, application code, API endpoint or provider permissions are introduced. A failed test means this **proposal candidate** must be investigated and does not automatically establish a production incident. The existing independent reviewer must inspect the exact PR revision, CI logs and fail-closed negative scenarios before any human acceptance.

## Release and rollback

Do not merge as a production feature or enable an untrusted privileged runner. The pull request is documentation, synthetic tests and opt-in CI only. Rollback is closing or reverting the scoped PR after appropriate review. Its branch does not authorize executing migration proposals or modifying durable financial records.
