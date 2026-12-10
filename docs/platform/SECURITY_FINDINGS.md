# Security finding continuity

**Review date:** 2026-09-24. This document preserves current engineering status without publishing credential values.

| Finding | Status | Evidence / next action |
| --- | --- | --- |
| User-editable compliance authority risk | **OPEN** | Historical `profiles_update_own` permits owner UPDATE and `compliance_status` remains an authoritative profile field consumed by API authorization. No forward migration was found that clearly makes that column server-only. Tracked in issue #109; production grants/policies require verification. |
| Synthetic/randomized intelligence represented as financial fact | **MITIGATED / production verification required** | Gate 05 identified legacy `calculate-yield` as synthetic canonical mutation. Forward migration `20260913052329_gate05_retire_legacy_financial_authority.sql` unschedules `calculate-yield-daily`, and regression tests assert retirement. Applied production state was not re-proven in this repository-only pass. |
| Embedded scheduled bearer credential | **OPEN** | Gate 05 records that a non-financial market-signal cron embeds a privileged bearer credential. No credential is reproduced here. Migrate that scheduler to safer secret delivery in a dedicated security task. |
| Legacy deployed code / repository reproducibility gaps | **MITIGATED / partially unverified** | Canonical Git/Vercel project mapping and SHA-bearing deployment evidence are documented. Some documentation-only commits are intentionally ignored/cancelled by Vercel, and exact custom-domain/project-setting inspection remains connector-limited. |
| Admin deployment/build convergence | **MITIGATED by finalization CI change** | `@neptlium/admin` has typecheck/lint/test/build scripts. Finalization adds an explicit CI Admin job; final status depends on the PR head check. |
| API deployment traceability | **MITIGATED / runtime version verification required** | API CI runs typecheck/lint/test/`vercel-build`; Vercel records Git SHAs. Exact current production deployment must still be read from deployment evidence rather than inferred from source. |

## Legacy browser write authority

**Review date:** 2026-12-02; applied state re-read 2026-12-10. Forward migration `20261202090000_contain_legacy_browser_write_authority.sql` has a disposable PostgreSQL 17 proof (`supabase/test/legacy-browser-authority/`, CI job `validate-legacy-browser-authority`). Only that job's result counts as evidence that the proof passed; on `main` at `26b2b7c5` it concluded `success` (run 48609465247, job 149377507337).

A migration-history entry alone does not prove enforcement. The statuses below rest on this environment observation: read-only SQL through the Supabase connector against Production (`udghxwlhztwxvkjaefjh`) and Dev (`ntbaoylcrwkowqqvzkno`) on 2026-12-10 between 18:52 and 18:58 UTC, reported by the implementer of this change and not independently re-verified. Re-read it before relying on it for a release.

- History: both projects list 52 versions, ending with `20261202090000` and `20261206120000`. The applied `20261202090000` text equals the repository file once whitespace and `;` are removed (Production holds it as 29 split statements, Dev as one).
- Source gap: `20261206120000` (fenced provider webhooks and NXN membership) is applied in both projects but has no file on `main`. Its source is open PR #225, and the applied text is identical to that file in both projects.
- Effective state, identical in both projects: none of the 17 policies the migration drops exist; browser roles hold write privileges only on `onboarding_drafts` (authenticated INSERT and UPDATE) and `notifications.read_at` (authenticated UPDATE); anon can SELECT only `assets`, `market_signals`, `protocols` and `whale_signals`; default privileges for `postgres` in `public` grant nothing to anon or authenticated; every public table has RLS enabled; `assert_treasury_super_admin` checks the `aal2` claim.
- Role state: `user_roles` has no rows, so no account holds `super_admin`.

| Finding | Status | Evidence / next action |
| --- | --- | --- |
| Self-verified transfer and withdrawal destinations | **MITIGATED** (implementer-observed 2026-12-10) | Owner policies on `transfer_aliases` and `withdrawal_addresses` let a customer insert or update `verified_at`, and anon could read every verified transfer destination. The migration drops these policies and revokes all browser access to both tables. |
| Anonymous alias enumeration | **MITIGATED** (implementer-observed 2026-12-10) | `aliases` had a `using (true)` read policy plus owner insert/update. Policies are dropped and browser access is revoked. |
| Browser-written deposit intents, device and notification evidence | **MITIGATED** (implementer-observed 2026-12-10) | Owners could insert `user_deposit_intents` with a chosen status, forge `trusted_devices` evidence shown in Admin, and insert or rewrite notifications. The migration removes those write paths. Owners keep read access, and for notifications they can update only `read_at`. |
| Browser-writable organizations and dead/anonymous insert policies | **MITIGATED** (implementer-observed 2026-12-10) | `organizations_update_own`, the `payment_intents` insert policy (grant was already SELECT-only) and `leads_insert_public` are dropped; organizations become owner read-only. |
| Table-wide browser grants and inherited default privileges | **MITIGATED** (implementer-observed 2026-12-10) | Baseline grants gave anon/authenticated INSERT/UPDATE/DELETE on 36 public tables, and default privileges extended that to new tables. The migration leaves authenticated with RLS-filtered reads, write access to its own onboarding draft, and `notifications.read_at`. Anon can read only `assets`, `market_signals`, `protocols` and `whale_signals`. New public tables get no browser privileges by default and need explicit reviewed grants. |
| Treasury commands accepted single-factor sessions | **MITIGATED** (implementer-observed 2026-12-10); no operator can act | Three layers require `aal2`. Database: `assert_treasury_super_admin` rejects sessions without the `aal2` claim. API: every `/v1/admin/*` route returns 403 `admin_mfa_required` before role lookup unless the session is `aal2` (`apps/api/src/admin-routes.ts`; `apps/api/test/admin-authority.test.mjs`). Admin: `requireAdminUser` sends other sessions to `/mfa/enroll` or `/mfa/challenge` (`apps/admin/lib/auth/guards.ts`; `apps/admin/test/admin-mfa.test.mjs`), which steers navigation and is not authorization. A requirement is not a working operator flow: an `aal1` redirect was observed on a local build (Proof on `43b4ad43`), but enrolment through to an `aal2` treasury command has not been exercised in any environment. With no `super_admin` row, no operator can currently satisfy Admin authorization or a treasury command; provisioning that role is an owner action. |
| Applied migration `20261206120000` has no source on `main` | **OPEN** | Both projects record it, and the production API already calls the webhook functions it creates, but a clean build or reset from `main` would not reproduce it. Reconcile forward-only by merging the byte-identical file from PR #225 under its own review; never edit or re-apply the recorded migration. Record who applied it, when and under which authorization. |

## Authority

An unresolved security finding must not be hidden by archival cleanup. Historical Gate records are preserved under `docs/archive/**`, while this document carries current status forward.

No finding in this document authorizes financial execution, provider activation, schema redesign, or weakening of fail-closed controls.
