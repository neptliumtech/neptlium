# Neptlium Supabase backend

This directory owns tracked PostgreSQL migration history shared by `apps/app` and `apps/admin`. Treat migrations and containment records as append-only. Never edit applied history; [`migration-checksums.sha256`](migration-checksums.sha256) records the SHA-256 of every migration file and `supabase/test/migration-checksums.test.mjs` fails if a recorded file changes, so a new migration adds its line (`sha256sum migrations/<file>.sql` from this directory) and never edits another; add a reviewed follow-up and validate locally or in staging before a separately authorized process. The API uses this database for durable principal, ledger, provider inbox and financial workflow state. See [architecture](../docs/architecture/ARCHITECTURE.md) and [canonical balances](../docs/financial/CANONICAL_BALANCES.md).

```sh
pnpm exec supabase start
pnpm exec supabase db reset --local
pnpm exec supabase db lint --local --level warning
```

Browser access uses publishable credentials and RLS. Service-role credentials remain server-only. Provider verification, custody, ledger, reconciliation, and execution infrastructure are not represented as complete.

## Migration verification and recovery

The migration checksum suite additionally compares every historical SQL file and
checksum entry with the trusted pull-request base (or previous main revision on
push). Run it locally with the full trusted revision:
```sh
MIGRATION_TRUSTED_BASE="$(git rev-parse origin/main)" bash supabase/test/verify-migration-history.sh
node --test supabase/test/migration-checksums.test.mjs
```
Manual CI runs without a previous revision prove manifest consistency and the
guard's negative regressions, not append-only history against another revision.
Checksum inputs are opened without following final-component symlinks, checked
as regular files using their open descriptors, and read through those same
descriptors. The checksum test requires platforms supporting no-follow and
nonblocking file opens; it fails closed when those flags are unavailable.
The recovered 20261206120000 migration is historical evidence only: checksum
parity does not demonstrate safe runtime cutover, provider event ordering, TEST
and LIVE isolation, Alchemy transfer identity, or effective database grants.
Any correction must be forward-only and independently reviewed; do not apply
or promote this recovery candidate on the basis of history checks alone.

Run resets only on the disposable local stack. Review schema order, RLS policies, grants, definer function search paths, concurrent operations and backfills. Run the PostgreSQL 17 fixtures listed in [CI](../docs/engineering/CI.md) and the affected tests under [test](test). Compare tracked history to the target migration ledger read-only before proposing any apply.

Before an authorized production migration, record backup availability, target scope, recovery ownership, and an isolated restore rehearsal. Restore into a separately approved non-production database with independent credentials and verify migration parity, RLS denial/allow cases, stable principal ownership, canonical balances and reconciliation. Document time to restore and data-loss window from actual evidence. A healthy provider project alone does not establish recoverability.
