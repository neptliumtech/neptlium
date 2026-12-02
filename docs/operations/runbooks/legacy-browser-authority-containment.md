# Runbook: legacy browser authority containment (PR #219)

Applies `20261202090000_contain_legacy_browser_write_authority.sql`.

**Authorization.** Each step below needs its own explicit executive approval, in this order:

1. The Dev apply.
2. The production apply.
3. Merging PR #219.

Nothing here is authorized by the PR itself, and this runbook has not been executed.

## Targets (verified read-only 2026-12-02)

| Environment | Supabase project | Git link | Migration ledger |
| --- | --- | --- | --- |
| Production | `Neptlium` `udghxwlhztwxvkjaefjh`, organization `Neptliumforge` | Default branch `main` linked to git `main` since 2026-11-21 | 50 versions, latest `20261021200000` |
| Dev | `Neptlium Dev` `ntbaoylcrwkowqqvzkno`, same organization | No git link | 50 versions, identical to production |

Policies are identical in both projects: 63 policies, digest `7c338de464c085344ac244eee731fc04`. Grants differ on one table: Dev grants browser roles on `audit_logs`, production does not.

## Merge behaviour

Whether merging into `main` applies migrations to production is **unverified**. The evidence:

- The production project has a branching record linked to git `main`.
- Supabase checks on `main` pushes since 2026-12-01 report "This git branch is not associated with any Supabase Branch" and are skipped.
- On 2026-11-11 the integration reported "Branching is supported only on the Pro plan or above".
- On 2026-12-01 it reported "Creating a new preview branch per PR is disabled".
- No migration has merged since the 2026-11-21 link, so there is no observed merge to confirm either way.
- The repository has no `supabase/config.toml`.

**Rule:** treat merging #219 as a production migration until the project owner confirms the "Deploy to production" setting in Supabase Project Settings, Integrations, GitHub.

The integration does not touch Dev. Vercel Preview deployments of App and Treasury currently use the **production** Supabase URL (`docs/operations/VERCEL.md`), so Preview is not isolated from production data.

## What the CI proof covers

Job `validate-legacy-browser-authority` runs `supabase/test/legacy-browser-authority/run.sql` against a disposable `postgres:17` service. It runs on every PR to `main` and has no Supabase credentials. The run:

1. Builds the pre-migration state from `fixture.sql`.
2. Proves each exposure, for example owner self-verification and anon reads of destinations.
3. Applies the tracked migration with `\ir`.
4. Proves containment and the preserved paths: owner reads, onboarding draft writes, notification read receipts, reference reads, and service role access.
5. Proves the AAL2 behaviour of `assert_treasury_super_admin`.

It does not prove production parity. The Dev pre-checks below do that.

## Affected functions

`assert_treasury_super_admin(uuid)` gains a fail-closed `aal2` check. Execute stays limited to `authenticated`, matching tracked history. Five functions call it first and inherit the requirement:

- `create_treasury_destination_candidate`
- `issue_treasury_destination_challenge`
- `consume_treasury_destination_challenge`
- `transition_treasury_destination`
- `record_treasury_destination_verification_failure`

`current_authenticated_principal_id()` is unchanged. Production has no `super_admin`, so no current operation is affected.

## Dev plan

1. **Pre-checks**, read-only against `ntbaoylcrwkowqqvzkno`:
   - `max(version)` is `20261021200000`.
   - The policy digest equals the value above.
   - All 47 tables named in the migration exist.
   - `assert_treasury_super_admin` source matches `20260913123000`.
   - Capture a grant snapshot for rollback evidence:

     ```sql
     select table_name, grantee, privilege_type
     from information_schema.role_table_grants
     where table_schema = 'public' and grantee in ('anon','authenticated');
     ```
2. **Apply** the exact migration file contents in one transaction. The file already uses `begin`/`commit`, so any failure leaves Dev unchanged. In the same session, record the ledger row under the tracked version, so history stays identical to the repository:

   ```sql
   insert into supabase_migrations.schema_migrations (version, name, statements)
   values ('20261202090000', 'contain_legacy_browser_write_authority', array['<file contents>']);
   ```
3. **Post-checks:**
   - 46 policies remain, since 17 were dropped.
   - `anon` holds only `SELECT` on `assets`, `market_signals`, `protocols` and `whale_signals`.
   - `authenticated` holds no `INSERT`, `UPDATE` or `DELETE` except `onboarding_drafts` and `notifications(read_at)`.
   - Security advisors show no new findings.
   - The Dev App preview still signs in and reads profile, settings and notifications. This applies only once a Dev-bound Preview exists; until then, record it as BLOCKED.
4. **Evidence:** record pre-check and post-check output, the executing identity and the timestamp on PR #219.

## Production plan (separate authorization)

1. Repeat the Dev pre-checks against `udghxwlhztwxvkjaefjh`.
2. Confirm a restorable backup exists and record its timestamp.
3. Apply and record the ledger row as for Dev.
4. Run the post-checks, plus one production `/v1/health` call.
5. Merge #219 only after the version is recorded. If the integration deploys on merge, it finds the version already present and applies nothing.

## Recovery

- **Failure during apply:** the transaction rolls back. Nothing changes and no ledger row is written.
- **Regression after apply:** the change is grants and policies only, with no data change. Restore the specific grant or policy the affected consumer needs, through a reviewed forward migration. Never re-grant `ALL`, and never restore the self-verification or public-read policies on `transfer_aliases`, `withdrawal_addresses` or `aliases`. No current consumer of the revoked privileges was found in source.
- **Treasury commands need to run before Admin MFA exists:** none can, because there is no `super_admin`. If one is provisioned before PR #218 is deployed, the operator must hold an `aal2` session. Do not remove the check.
