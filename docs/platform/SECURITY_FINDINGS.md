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

**Review date:** 2026-12-02. Production and Dev grants and policies were inspected read-only and matched; the affected legacy tables held no rows, and no browser code reads or writes them. Containment is **TRANSITION**: forward migration `20261202090000_contain_legacy_browser_write_authority.sql` is authored with a disposable PostgreSQL 17 proof (`supabase/test/legacy-browser-authority/`, CI job `validate-legacy-browser-authority`). Only that CI job's result counts as evidence that the proof passed. Applied state on 2026-12-10, read from the Supabase migration history: production and Dev both record `20261202090000` (and the later `20261206120000` from open PR #225). Both environments therefore enforce the containment and the `aal2` treasury requirement below.

| Finding | Status | Evidence / next action |
| --- | --- | --- |
| Self-verified transfer and withdrawal destinations | **TRANSITION** | Owner policies on `transfer_aliases` and `withdrawal_addresses` let a customer insert or update `verified_at`, and anon could read every verified transfer destination. The migration drops these policies and revokes all browser access to both tables. |
| Anonymous alias enumeration | **TRANSITION** | `aliases` had a `using (true)` read policy plus owner insert/update. Policies are dropped and browser access is revoked. |
| Browser-written deposit intents, device and notification evidence | **TRANSITION** | Owners could insert `user_deposit_intents` with a chosen status, forge `trusted_devices` evidence shown in Admin, and insert or rewrite notifications. The migration removes those write paths. Owners keep read access, and for notifications they can update only `read_at`. |
| Browser-writable organizations and dead/anonymous insert policies | **TRANSITION** | `organizations_update_own`, the `payment_intents` insert policy (grant was already SELECT-only) and `leads_insert_public` are dropped; organizations become owner read-only. |
| Table-wide browser grants and inherited default privileges | **TRANSITION** | Baseline grants gave anon/authenticated INSERT/UPDATE/DELETE on 36 public tables, and default privileges extended that to new tables. The migration leaves authenticated with RLS-filtered reads, write access to its own onboarding draft, and `notifications.read_at`. Anon can read only `assets`, `market_signals`, `protocols` and `whale_signals`. New public tables get no browser privileges by default and need explicit reviewed grants. |
| Treasury commands accepted single-factor sessions | **TRANSITION** | `assert_treasury_super_admin` now requires the `aal2` JWT claim and fails closed. Admin requires an `aal2` session at its route guard (`apps/admin/lib/auth/guards.ts`) and the API independently requires `aal2` on `/v1/admin/*`, so operators present a step-up session before treasury destination commands. No production `user_roles` row exists on 2026-12-10, so no operator can currently satisfy the command. |

## Admin server action origins

**Review date:** 2026-12-10.

| Finding | Status | Evidence / next action |
| --- | --- | --- |
| Admin server actions trusted the customer application origin | **TRANSITION** | `apps/admin/next.config.mjs` listed `app.neptlium.com` in `serverActions.allowedOrigins`, which exempts that origin from Next.js same-origin checks on admin server actions (role changes, deposit completion, withdrawal and allocation decisions). `app` and `admin` are same-site, so admin session cookies accompany such requests. Script running on `app.neptlium.com` could therefore invoke admin actions with an operator's session. The customer origin is removed. Development proxies (`localhost:3002`, `*.app.github.dev`) are trusted only when `next dev` runs (`NODE_ENV=development`); every other build accepts same-origin server actions only. `apps/admin/test/single-admin-security.test.mjs` loads the config under production, test and development and pins each list. Takes effect on the next Admin production deployment; the deployed Admin revision is unverified. API authorization, `super_admin` and `aal2` checks were unchanged and still apply. |
| Customer app trusts `*.app.github.dev` for server actions in production builds | **OPEN** (low) | `apps/app/next.config.mjs` lists `*.app.github.dev`. The origin is cross-site, and `@supabase/ssr` session cookies default to `SameSite=Lax` (no override in `packages/lib`), so they are not sent on its POSTs. The entry should follow the Admin pattern in a separate App change. |

## Authority

An unresolved security finding must not be hidden by archival cleanup. Historical Gate records are preserved under `docs/archive/**`, while this document carries current status forward.

No finding in this document authorizes financial execution, provider activation, schema redesign, or weakening of fail-closed controls.
