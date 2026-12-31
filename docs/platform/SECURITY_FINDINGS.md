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

**Review date:** 2026-12-02. Production and Dev grants and policies were inspected read-only and matched; the affected legacy tables held no rows, and no browser code reads or writes them. Containment is **TRANSITION**: forward migration `20261202090000_contain_legacy_browser_write_authority.sql` is authored with a disposable PostgreSQL 17 proof (`supabase/test/legacy-browser-authority/`, CI job `validate-legacy-browser-authority`). Only that CI job's result counts as evidence that the proof passed. The migration has not been applied to any environment.

| Finding | Status | Evidence / next action |
| --- | --- | --- |
| Self-verified transfer and withdrawal destinations | **TRANSITION** | Owner policies on `transfer_aliases` and `withdrawal_addresses` let a customer insert or update `verified_at`, and anon could read every verified transfer destination. The migration drops these policies and revokes all browser access to both tables. |
| Anonymous alias enumeration | **TRANSITION** | `aliases` had a `using (true)` read policy plus owner insert/update. Policies are dropped and browser access is revoked. |
| Browser-written deposit intents, device and notification evidence | **TRANSITION** | Owners could insert `user_deposit_intents` with a chosen status, forge `trusted_devices` evidence shown in Admin, and insert or rewrite notifications. The migration removes those write paths. Owners keep read access, and for notifications they can update only `read_at`. |
| Browser-writable organizations and dead/anonymous insert policies | **TRANSITION** | `organizations_update_own`, the `payment_intents` insert policy (grant was already SELECT-only) and `leads_insert_public` are dropped; organizations become owner read-only. |
| Table-wide browser grants and inherited default privileges | **TRANSITION** | Baseline grants gave anon/authenticated INSERT/UPDATE/DELETE on 36 public tables, and default privileges extended that to new tables. The migration leaves authenticated with RLS-filtered reads, write access to its own onboarding draft, and `notifications.read_at`. Anon can read only `assets`, `market_signals`, `protocols` and `whale_signals`. New public tables get no browser privileges by default and need explicit reviewed grants. |
| Treasury commands accepted single-factor sessions | **TRANSITION** | `assert_treasury_super_admin` now requires the `aal2` JWT claim and fails closed. Admin currently has no MFA step-up flow, so once the migration is applied, treasury destination commands fail until operators can present an `aal2` session. Sequence the MFA work with the apply. |

## Admin server action origins

**Review date:** 2026-12-10.

| Finding | Status | Evidence / next action |
| --- | --- | --- |
| Admin server actions trusted the customer application origin | **TRANSITION** (fixed in source, not deployed) | Before: `apps/admin/next.config.mjs` listed `localhost:3002`, `app.neptlium.com` and `*.app.github.dev` in `serverActions.allowedOrigins` for every build, and Next.js skips its Origin-to-host comparison for listed origins. After: the config is a function of the Next.js phase and lists the two development proxies only for `PHASE_DEVELOPMENT_SERVER` (`next dev`). `next build`, which also produces Vercel Preview and Production deployments, and `next start` add no Origin exception and rely on Next.js's native Origin-to-host check. |
| Customer app trusts `*.app.github.dev` for server actions in every build | **OPEN** (low, provisional) | `apps/app/next.config.mjs` lists `*.app.github.dev`, which is cross-site to `neptlium.com`. If App session cookies are `SameSite=Lax` (the `@supabase/ssr` default; `packages/lib/src/supabase` sets no override), browsers do not attach them to cross-site POSTs. Deployed App cookie attributes were not observed, so the severity is provisional. Apply the Admin phase pattern in a separate App change. |

Impact of the Admin finding, stated conditionally: `app.neptlium.com` and `admin.neptlium.com` share the site `neptlium.com`, so browsers treat requests between them as same-site. If an operator held an Admin session cookie whose SameSite attribute allows same-site requests (the `@supabase/ssr` default `Lax` does; deployed Admin cookie attributes were not observed), a form POST from script on `app.neptlium.com` would carry it past the Origin check into Admin server actions: role changes, deposit completion, withdrawal and allocation decisions. Whether such a request could change anything then depends on the API's authorization of that operator session, which this change does not touch.

Evidence and limits for the Admin fix:

- Phase, not `NODE_ENV`: `next build` keeps a `NODE_ENV` inherited from its environment, so `NODE_ENV` cannot tell a development server from a build. The phase is set by the Next.js command.
- Allowlist values: `apps/admin/test/single-admin-security.test.mjs` loads the config in a fresh Node process per `NODE_ENV` (`production`, `development`, `test`, unset) and asserts the list for every phase. It does not exercise requests.
- Requests: `apps/admin/test/requests/production-server-action-origin.test.mjs` starts the built server with a controlled environment whose API origin is a local recorder, and preloads `outbound-guard.cjs`, which refuses and logs any non-loopback connection from the server process. Fetch-style action posts with the Admin origin pass the Origin check. Fetch-style and form (multipart) action posts from `app.neptlium.com`, the development proxies, other Neptlium hosts, lookalike and `null` origins are rejected. Signed-out requests to protected routes, and a signed-out post of the compiled `updateUserRole` action to its own page, redirect to Admin's `/login` (relative, or on the Admin or loopback origin). The recorder receives no request and the guard logs no blocked connection. That is a routing check, not proof of role-change authorization.
- Both tests run in CI `validate-admin`. Only that job's result on the exact head counts as evidence that they passed.
- `next dev` acceptance of the development proxies is not request-tested in CI; the allowlist-value test checks the configured list only. A Proof run on PR #253 head `4d9a159f` observed `next dev` accepting `localhost:3002` and `*.app.github.dev` origins and rejecting `app.neptlium.com`. That observation is not CI evidence and does not carry to later revisions.
- The Origin check is a CSRF control for browser requests. It is not authentication or authorization. Next.js lets requests without an Origin header through; browsers send Origin on these POSTs.
- Not tested: behaviour behind the Vercel edge at `admin.neptlium.com`, including forwarded-host handling, and an authenticated operator session.
- The fix takes effect only on an Admin deployment built from a revision that contains it. The deployed Admin revision and its effective policy are unverified. Every Admin build made before this fix lists `app.neptlium.com`, including `59291e39`, the last Admin production deployment GitHub records as successful (2026-09-13). Rolling back to any such build restores the customer-origin exception.

## Authority

An unresolved security finding must not be hidden by archival cleanup. Historical Gate records are preserved under `docs/archive/**`, while this document carries current status forward.

No finding in this document authorizes financial execution, provider activation, schema redesign, or weakening of fail-closed controls.
