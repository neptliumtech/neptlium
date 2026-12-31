# Application delivery contracts

This document is the per-application delivery contract for the eight Neptlium applications and five shared packages. For each one it records the ownership boundary, shared dependencies, required environment variable names, test coverage, CI coverage, deployment target, CURRENT implementation against TARGET, and the gates for releasing it independently. It does not restate product, financial, identity or design doctrine: each contract links to the subject document that owns that doctrine, and that document wins when they differ.

The root [engineering constitution](../../AGENTS.md) and the nearest nested `AGENTS.md` still govern every change (only [`apps/web`](../../apps/web/AGENTS.md) has one). `package.json` in each workspace is the command contract; `vercel.json` in each application is the build and ignore-step contract. Source, tests and configuration win over this document.

Vocabulary: **CURRENT**, **TRANSITION** and **TARGET** classify architecture state. **PASS**, **FAIL**, **BLOCKED** and **NOT RUN** classify checks. **UNKNOWN** marks a fact that could not be established with the access available; it never means zero or absent.

## Baseline, 2026-12-10

**CURRENT.** Source claims were verified read-only against `main` at `dbf2c78f` (merged into this branch). Runtime claims come from read-only public probes, read-only Supabase inspection and GitHub Actions run history on 2026-12-10. No Vercel credential was available, so every Vercel project setting and every deployed revision other than the API's is **UNKNOWN**.

| App                   | Vercel project      | Domain                  | Public probe, 2026-12-10                                                                  | Deployed revision                                                 |
| --------------------- | ------------------- | ----------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| [web](#web)           | `neptlium-web`      | `neptlium.com`          | 308 to `www.neptlium.com`, 200                                                            | UNKNOWN                                                           |
| [app](#app)           | `neptlium-app`      | `app.neptlium.com`      | `/` 307 to `/auth/sign-in`, 200                                                           | UNKNOWN                                                           |
| [treasury](#treasury) | `neptlium-treasury` | `treasury.neptlium.com` | `/` 307 to `/dashboard`, 307 to `/auth/sign-in?next=%2Fdashboard`, 200                    | UNKNOWN                                                           |
| [pay](#pay)           | `neptlium-pay`      | `pay.neptlium.com`      | 200                                                                                       | UNKNOWN                                                           |
| [admin](#admin)       | `neptlium-admin`    | `admin.neptlium.com`    | `/login` 200; `/` 307 to `/dashboard`, which returns 404                                  | UNKNOWN; the 404 does not match `main` (see [admin](#admin))      |
| [api](#api)           | `neptlium-api`      | `api.neptlium.com`      | `/v1/health` 200: `environment` production, `database` ready, `governed_financial_storage` ready | `build_id` `4ff9b49c` (merge of #189, 2026-11-28), 172 commits behind `dbf2c78f` |
| [docs](#docs)         | `neptlium-docs`     | `docs.neptlium.com`     | 200                                                                                       | UNKNOWN                                                           |
| [status](#status)     | `neptlium-status`   | `status.neptlium.com`   | 200                                                                                       | UNKNOWN                                                           |

- Project names are taken from [Vercel](../operations/VERCEL.md) and were not re-read from Vercel. Root directory, production branch, install command, Git connection, environment-variable presence and rollback targets are UNKNOWN for every project.
- `/v1/health` reports providers `alchemy: configured_observation_only`, `circle: configured`, `stripe: configured_webhook_evidence_only`. These are configuration states. `CONFIGURED != LIVE CAPABILITY`; see [providers](../platform/PROVIDERS.md).
- The served API predates 12 commits that change `apps/api` on `main`, including API-side AAL2 enforcement for every `/v1/admin/*` route (`6f0d2ad6`, #218) and `GET /v1/admin/overview`. Neither is live.

## Deployment provenance

**CURRENT.**

- Only the API reports its revision (`build_id`, from `API_BUILD_ID` or `VERCEL_GIT_COMMIT_SHA` in `apps/api/src/config.ts`). No other surface exposes one, so their deployed revisions are UNKNOWN until read from Vercel's alias and deployment records.
- GitHub deployment records are stale and are **not provenance**. For example, at the 2026-12-08 baseline the latest GitHub production record for the API named `c2bd256e` while the API served `4ff9b49c`.
- A merge to `main` is not a release. `main` is 172 commits ahead of the served API.
- `.github/workflows/nextjs.yml` (added in `dbf2c78f`) is an unintended GitHub Pages starter. It is not a deployment path for any Neptlium surface; it runs `npm ci` and `next build` at the repository root on every push to `main`. Its one run (on `dbf2c78f`, run `47979633875`) concluded failure. Its removal is prepared in a separate PR.

**TARGET.** Every production release records Vercel deployment ID, served Git SHA, time and authorizer, read from Vercel rather than from GitHub deployment records, and every surface can report its served SHA the way the API does.

## Migration history

**CURRENT (TRANSITION drift).**

| Location                                       | Migrations | Latest                                                       |
| ---------------------------------------------- | ---------- | ------------------------------------------------------------ |
| `main` `supabase/migrations/`                  | 51 files   | `20261202090000_contain_legacy_browser_write_authority`      |
| Production Supabase `udghxwlhztwxvkjaefjh`     | 52 records | `20261206120000_fenced_provider_webhooks_and_nxn_membership` |
| Dev Supabase `ntbaoylcrwkowqqvzkno` (separate database) | 52 records | `20261206120000_fenced_provider_webhooks_and_nxn_membership` |

The 52nd migration comes from open PR #225 and was applied to both projects out-of-band, before merge. Its recorded statement SHA-256 is `d79a76860a84e91489296f0adffdb276783492d20a689bbd5d8e33af63c790f9`, which equals the SHA-256 of `supabase/migrations/20261206120000_fenced_provider_webhooks_and_nxn_membership.sql` at #225 head `abf9a93b` byte-for-byte. The repository therefore does not contain every applied migration.

**TARGET.** `main` contains every applied migration, byte-identical to what each project recorded, and every apply follows the authorized procedure in [database](../../supabase/README.md).

**Reconciliation path.** Merge #225 without modifying its migration file; any edit would produce a statement different from the one both projects recorded. After merge, verify that the file's SHA-256 on `main` is still `d79a7686...` and that both projects list the same 52 versions as `main`. Until then, no new migration may assume 51 applied migrations, and no forward migration may be authored against a schema that omits the 52nd.

## Production data and database security posture

**CURRENT**, read-only, 2026-12-10. These are observed counts at that time; they say nothing about activity held only at providers.

| Observation (Production)                                                    | Value                                     | Consequence                                                                                   |
| --------------------------------------------------------------------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------- |
| `provider_webhook_inbox`, `subscriptions`, `ledger_postings`, `funding_intents` | 0 rows each; `pg_stat` `n_tup_ins` 0      | No rows exist and no inserts are recorded since the last statistics reset    |
| `user_roles`                                                                | 0 rows                                    | No operator role is assigned; no account can pass Admin `super_admin` authorization           |
| Auth users                                                                  | 5                                         | Identity exists; authentication grants no financial or administrative authority by itself     |

Supabase security advisors report the same findings on Production and Dev: `authenticated_security_definer_function_executable` (WARN), `auth_leaked_password_protection` (WARN), `rls_enabled_no_policy` (INFO). Remediation is unowned (**TARGET**, see [known gaps](#known-gaps)).

## CI coverage

**CURRENT**, from `.github/workflows/` on `dbf2c78f`.

| Workflow                         | Trigger                                                    | Covers                                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ci.yml`                         | Every PR to `main`, push to `main`; no path filter         | `validate-stripe-ingress`: api typecheck, lint, test, `vercel-build` plus four `supabase/test` contracts. `validate-app`: lib typecheck; app typecheck, lint, test, build. `validate-admin`: admin typecheck, lint, test, build. `validate-web`: ui typecheck, lint; web typecheck, lint, `test:node`, `test:unit`, build. `validate-canonical-balances`, `validate-profile-authority`, `validate-legacy-browser-authority`: PostgreSQL 17 fixtures |
| `product-family-validate.yml`    | Every PR; push to `main`                                   | `scripts/validate-product-hierarchy.mjs`; types typecheck, lint; treasury, pay, docs, status and web typecheck, lint, test, build                                                                                                                                                                                                                      |
| `platform-core-validate.yml`     | PRs touching `apps/api/**` or `supabase/migrations/**`     | api typecheck, lint, test, `vercel-build`; migration-authority and `supabase/test` contracts                                                                                                                                                                                                                                                           |
| `vercel-ci.yml`                  | PRs to `main` touching `apps/**`, `packages/**`, root manifests | `integration-contract` (`scripts/vercel-ci-check.mjs`: every app has build, typecheck and lint scripts that do not deploy); `shared-ui`: ui typecheck                                                                                                                                                                                              |
| `web-preview-browser-qa.yml`     | PRs to `main` touching web, ui, root manifests              | Builds web and app; runs the full web Playwright suite on GitHub-hosted Ubuntu                                                                                                                                                                                                                                                                         |
| `web-dark-surface-qa.yml`        | PRs touching web global CSS or its spec                    | Playwright `dark-surfaces.spec.ts` before and after                                                                                                                                                                                                                                                                                                    |
| `auth-reference-audit.yml`       | Every PR; push to `main`                                   | `scripts/retired-auth-contract.mjs`, repository-wide                                                                                                                                                                                                                                                                                                   |
| `isolated-rls-proof.yml`         | PRs touching `tests/rls-exact-production.sql`; dispatch    | Disposable PostgreSQL RLS proof                                                                                                                                                                                                                                                                                                                        |
| `cei-security-tests.yml`         | PRs touching CEI/NEA scripts                               | CEI and NEA script tests                                                                                                                                                                                                                                                                                                                               |
| `codex-engineering.yml`          | Dispatch only                                              | CEI and NEA-01 independent review                                                                                                                                                                                                                                                                                                                      |
| `rea-connectivity.yml`           | Dispatch only                                              | Connectivity probe                                                                                                                                                                                                                                                                                                                                     |
| `nextjs.yml`                     | Push to `main`                                             | Unintended; see [deployment provenance](#deployment-provenance)                                                                                                                                                                                                                                                                                        |

**Independent review is BLOCKED.** The 13 most recent Codex Engineering Runner runs (2026-12-06 to 2026-12-08) all failed at `Preflight NEA identity (fail closed)`, because five NEA configuration values are not provisioned: `NEA_OPENAI_API_KEY`, `NEA_APP_PRIVATE_KEY`, `NEA_APP_ID`, `NEA_REVIEW_MODEL`, `NEA_APPROVED_MODELS` ([GitHub governance](GITHUB_GOVERNANCE.md)). NEA-01 status is therefore BLOCKED for every PR until they are provisioned.

`supabase/test/auth-email-templates.test.mjs` is not run by any workflow. No workflow runs a package-level test, because no shared package has tests.

## Shared packages

A change to a shared package must be verified in every consumer below. Declared-but-unused dependencies still trigger the ignore step of `app` and `admin` (path list) and the `turbo query affected` ignore step of the others, so they count as consumers for release planning. `apps/api` consumes no shared package except the TypeScript base configuration.

| Field                | `@neptlium/config`                                                                                     | `@neptlium/design-system`                                                  | `@neptlium/lib`                                                                                                                                                                  | `@neptlium/types`                                                                                  | `@neptlium/ui`                                                                                                        |
| -------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Ownership boundary   | TypeScript base, ESLint, Prettier and Tailwind configuration                                           | Compatibility CSS (`tokens.css`, `utilities.css`) and Tailwind config layered on `@neptlium/ui` | Supabase clients (`supabase/browser`, `server`, `proxy`, `admin`), `rbac`, `validation`, `custody`                                                                                 | Shared TypeScript types, including `product-family.ts`                                            | Canonical tokens (`src/styles/tokens.css`), components, layouts, shell, theme; design authority with [design system](../experience/DESIGN_SYSTEM.md) |
| Consumers in source  | `tsconfig.json` `extends` in admin, api, app, lib, types, ui                                           | admin, app (`global.css`, `transpilePackages`)                             | admin, app, treasury, through `rbac`, `supabase/browser`, `supabase/server`, `supabase/proxy`, `validation` only                                                                  | No source import; `transpilePackages` in admin and app; `scripts/validate-product-hierarchy.mjs`   | admin, app, treasury, web (components); docs, pay, status (`styles/brand.css` only); design-system                    |
| Declared, unused     | none                                                                                                   | none                                                                       | `supabase/admin` and `custody` exports have no application importer                                                                                                              | docs, pay, status, treasury, ui                                                                    | none                                                                                                                  |
| Environment names    | none                                                                                                   | none                                                                       | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; unused exports read `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CUSTODY_PROVIDER_ID`, `CUSTODY_PROVIDER_URL`, `CUSTODY_PROVIDER_API_KEY` | none                                                                                               | none                                                                                                                  |
| Tests                | none                                                                                                   | none                                                                       | none                                                                                                                                                                             | none                                                                                               | none                                                                                                                  |
| CI                   | none (its `lint` script is not run by any workflow)                                                    | none directly; exercised by app and admin builds                           | typecheck in `ci.yml` `validate-app` only; no lint                                                                                                                               | typecheck and lint in `product-family-validate.yml`                                                | typecheck and lint in `ci.yml` `validate-web`; typecheck in `vercel-ci.yml` `shared-ui`; consumer builds              |
| TARGET               | Single membership catalogue authority (see [membership catalogue](#membership-catalogue))              | Converge into `@neptlium/ui` or document its retained scope                | Server-only service-role and custody code leaves the browser-consumed package or gains a reviewed `server-only` boundary; lint in CI                                            | Remove unused declarations or adopt the types in source                                            | Package-level tests for shared primitives                                                                             |

## Application contracts

Each contract uses the same fields. "Doctrine" links the subject document that owns purpose, scope, authorization and journeys in detail. Test counts are `node --test`, Vitest or Playwright cases counted in source on `dbf2c78f`; "source-text" means the test reads files and asserts on their text rather than executing the code.

### web

| Field                            | Contract                                                                                                                                                                                                                      |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ownership boundary               | Public institutional marketing, brand, editorial and SEO. Not financial authority and not an engineering-status surface.                                                                                                     |
| Doctrine                         | [Web contract](../../apps/web/AGENTS.md), [product constitution](../product/PRODUCT.md), [hierarchy](../product/HIERARCHY.md), [assets](../experience/ASSETS.md)                                                              |
| Routes                           | 59 static App Router pages; taxonomy in `apps/web/lib/content/public-architecture.ts` (`ROUTE_POLICY`); redirects in `apps/web/next.config.mjs`                                                                               |
| Shared dependencies              | `@neptlium/ui`                                                                                                                                                                                                                |
| API contracts                    | None. No runtime API or data calls.                                                                                                                                                                                           |
| Authentication and authorization | None. Sign-in and sign-up link to `app.neptlium.com` and `treasury.neptlium.com`.                                                                                                                                             |
| Environment names                | None at runtime (`apps/web/.env.example`). Test harness only: `NEPTLIUM_WEB_BASE_URL`, `NEPTLIUM_APP_QA_URL`, `NEPTLIUM_VISUAL_PHASE`, `CI`.                                                                                  |
| Tests                            | `test/`: 38 Node files, 119 cases; 36 read source files as text and 7 import modules. `unit/`: 4 Vitest files, 16 cases that execute modules. `tests/e2e/`: 13 Playwright specs, 36 cases, run only in the browser QA workflows.     |
| CI                               | `ci.yml` `validate-web`, `product-family-validate.yml`, `web-preview-browser-qa.yml`, `web-dark-surface-qa.yml`                                                                                                               |
| Deployment target                | Vercel `neptlium-web`; `buildCommand` `pnpm --filter @neptlium/web build`; ignore step `turbo query affected --packages @neptlium/web`                                                                                         |
| CURRENT                          | Static marketing site. `SITE.url` (`apps/web/lib/content/site.ts`), canonical tags and the sitemap use the apex while the apex 308s to `www`.                                                                                  |
| TARGET                           | One canonical host decided and applied consistently (an apex cutover runbook is proposed in open PR #258)                                                                                                                     |
| Release gates                    | `validate-web` and product-family PASS; browser QA PASS on Ubuntu; route inventory and redirects resolve; no fabricated factual claims; NEA-01 (BLOCKED); served revision recorded from Vercel. Independent of API and database. |

### app

| Field                            | Contract                                                                                                                                                                                                                                                                                                              |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ownership boundary               | Authenticated individual customer application: Capital on `main` (open #239 proposes the customer name Neptlium Wealth). Interaction surface only; never authorization or financial authority.                                                                                                                      |
| Doctrine                         | [Capital](../product/CAPITAL.md), [identity](../platform/IDENTITY.md), [account boundaries](../product/ACCOUNT_BOUNDARIES.md), [Capital Account](../financial/CAPITAL_ACCOUNT.md), [funding](../financial/FUNDING.md)                                                                                                 |
| Routes                           | 54 pages and 2 route handlers (`auth/callback`, `auth/recovery`): `(auth)/*`, `/onboarding`, `/dashboard/*`. `proxy.ts` protects `/dashboard` and `/onboarding`.                                                                                                                                                      |
| Shared dependencies              | `@neptlium/ui`, `@neptlium/lib`, `@neptlium/design-system`; `@neptlium/types` (`transpilePackages` only); `@neptlium/config` (`tsconfig`)                                                                                                                                                                            |
| API contracts                    | `/v1/account`, `/v1/customer`, `/v1/capital-account`, `/v1/capital-activity`, `/v1/funding`, `/v1/allocation`, `/v1/investment-orders`, `/v1/notifications`, `/v1/documents`, `/v1/theses`, `/v1/entities`, `/v1/treasury` through `apps/app/lib/api/client.ts`. External: SEC data (`data.sec.gov`, `www.sec.gov`). |
| Authentication and authorization | Supabase Auth; the access token is sent to the API as a bearer token. Authorization is server-owned in `apps/api`.                                                                                                                                                                                                   |
| Environment names                | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `NEPTLIUM_API_URL`; server-only `NEPTLIUM_PREVIEW_API_BYPASS_SECRET`, `NEPTLIUM_SEC_USER_AGENT`; `VERCEL_ENV`. Production requires exact `NEXT_PUBLIC_SITE_URL` and `NEPTLIUM_API_URL` origins (`lib/runtime-config.ts`); Preview requires the Dev Supabase project (`next.config.mjs`, `lib/api/client.ts`). |
| Tests                            | 31 Node files, 211 cases; 27 files are source-text only, 4 import modules                                                                                                                                                                                                                                             |
| CI                               | `ci.yml` `validate-app`; app is also built in `web-preview-browser-qa.yml`                                                                                                                                                                                                                                            |
| Deployment target                | Vercel `neptlium-app`; framework build; ignore step is a path-list `git diff` over the app, four shared packages and root manifests                                                                                                                                                                                   |
| CURRENT                          | Sign-in, onboarding and dashboard views over API state with explicit unknown and unavailable states. Production has no funding intents, ledger postings or subscriptions.                                                                                                                                            |
| TARGET                           | Journeys accepted on a Preview bound to Dev, against an API build that serves every route this build calls                                                                                                                                                                                                           |
| Release gates                    | `validate-app` PASS; the deployed API serves every `/v1` route this build calls (the API is 172 commits behind `main`); unknown never shown as zero; provider-observed state never shown as available or reconciled; NEA-01 (BLOCKED); served revision recorded.                                                     |

### treasury

| Field                            | Contract                                                                                                                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ownership boundary               | Organizational Treasury for businesses, finance teams and treasury operators                                                                                  |
| Doctrine                         | [Treasury](../product/TREASURY.md), [transfers](../financial/TRANSFERS.md), [account boundaries](../product/ACCOUNT_BOUNDARIES.md)                             |
| Routes                           | `/`, `/auth/sign-in`, `/onboarding`, `/dashboard/[[...section]]`; `proxy.ts` protects `/dashboard` and `/onboarding`                                           |
| Shared dependencies              | `@neptlium/ui`, `@neptlium/lib`; `@neptlium/types` declared, unused                                                                                            |
| API contracts                    | None in source. `/v1/treasury/*` is API-owned and has no Treasury consumer.                                                                                    |
| Authentication and authorization | Supabase Auth sign-in only; no organization membership, role or policy is read                                                                                 |
| Environment names                | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `VERCEL_ENV` read; `NEXT_PUBLIC_SITE_URL`, `NEPTLIUM_API_URL` declared in `.env.example`, not read. Preview requires the Dev Supabase project (`next.config.mjs`). |
| Tests                            | 2 Node files, 8 cases, source-text only                                                                                                                        |
| CI                               | `product-family-validate.yml`                                                                                                                                  |
| Deployment target                | Vercel `neptlium-treasury`; `buildCommand` `pnpm --filter @neptlium/treasury build`; ignore step `turbo query affected --packages @neptlium/treasury`           |
| CURRENT                          | Supabase sign-in plus a static dashboard that renders unavailable organization and Treasury state                                                              |
| TARGET                           | Organization context and Treasury projections served by the API from durable membership                                                                        |
| Release gates                    | product-family PASS; sign-in and onboarding on Preview; no organization authority inferred from authentication; NEA-01 (BLOCKED). Independent of API today.   |

### pay

| Field                            | Contract                                                                                                                    |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Ownership boundary               | Payment and collection presentation for invoice and payment recipients. Presentation is not financial authority.            |
| Doctrine                         | [Pay](../product/PAY.md), [payments](../financial/PAYMENTS.md)                                                              |
| Routes                           | `/`, `/i/[publicToken]`                                                                                                     |
| Shared dependencies              | `@neptlium/ui` (`brand.css` only); `@neptlium/types` declared, unused                                                       |
| API contracts                    | None in source                                                                                                              |
| Authentication and authorization | None                                                                                                                        |
| Environment names                | None read; `NEXT_PUBLIC_SITE_URL`, `NEPTLIUM_API_URL` declared in `.env.example`                                            |
| Tests                            | 1 Node file, 2 cases, source-text only                                                                                      |
| CI                               | `product-family-validate.yml`                                                                                               |
| Deployment target                | Vercel `neptlium-pay`; workspace `buildCommand`; turbo-affected ignore step                                                 |
| CURRENT                          | Placeholder. `/i/[publicToken]` checks only token length and renders "payment execution unavailable" with empty fields.     |
| TARGET                           | Server-authoritative payment intent state from the API; see [payments](../financial/PAYMENTS.md)                            |
| Release gates                    | product-family PASS; both routes render; malformed tokens rejected; no payment capability implied; NEA-01 (BLOCKED)         |

### admin

| Field                            | Contract                                                                                                                                                                                                                                                                              |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ownership boundary               | Neptlium One internal operations: operator comprehension, risk visibility, governed control and auditability. Exact `super_admin` operators only. A status mutation proves nothing about execution, settlement, posting or reconciliation.                                           |
| Doctrine                         | [Admin operations](../operations/ADMIN.md), [identity](../platform/IDENTITY.md), [security findings](../platform/SECURITY_FINDINGS.md)                                                                                                                                                |
| Routes                           | 15 pages: `(auth)/login`, `mfa/challenge`, `mfa/enroll`, `unauthorized`; `(admin)/dashboard` and `allocations`, `capabilities`, `deposits`, `operations`, `security`, `transactions`, `users`, `users/[id]`, `withdrawals`. `proxy.ts` redirects unauthenticated `/dashboard` and `/mfa/` requests to `/login`. |
| Shared dependencies              | `@neptlium/ui`, `@neptlium/lib`, `@neptlium/design-system`; `@neptlium/types` (`transpilePackages` only); `@neptlium/config` (`tsconfig`)                                                                                                                                            |
| API contracts                    | `/v1/admin/*` through `apps/admin/lib/api/client.ts`                                                                                                                                                                                                                                  |
| Authentication and authorization | Supabase Auth with AAL2 required by `apps/admin/lib/auth/guards.ts`, plus persisted API-side `super_admin`. Server actions accept `app.neptlium.com` in `allowedOrigins` on `main`; open #253 removes it ([security findings](../platform/SECURITY_FINDINGS.md)).                    |
| Environment names                | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEPTLIUM_API_URL`; server-only `NEPTLIUM_PREVIEW_API_BYPASS_SECRET`; `VERCEL_ENV`. `NEXT_PUBLIC_SITE_URL` is declared in `.env.example` and CI but not read. Preview requires the Dev Supabase project.         |
| Tests                            | 6 Node files, 25 cases, source-text only                                                                                                                                                                                                                                              |
| CI                               | `ci.yml` `validate-admin`                                                                                                                                                                                                                                                             |
| Deployment target                | Vercel `neptlium-admin`; framework build; path-list `git diff` ignore step                                                                                                                                                                                                            |
| CURRENT                          | Production `/dashboard` returns 404 although `main` serves a protected `/dashboard`, so the deployed revision differs from `main` (UNKNOWN which). Production has no `user_roles` rows, so no operator can be authorized. The served API lacks API-side AAL2 and `/v1/admin/overview`. |
| TARGET                           | Admin on `main` deployed against an API release that includes AAL2 enforcement and the overview route, with at least one reviewed operator role assignment                                                                                                                            |
| Release gates                    | `validate-admin` PASS; #253 merged; API released first with AAL2 and `/v1/admin/overview`; served Admin revision confirmed in Vercel; non-`super_admin`, AAL1 and unauthenticated access denied; every governed command audited; NEA-01 (BLOCKED).                                    |

### api

| Field                            | Contract                                                                                                                                                                                                                                                                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ownership boundary               | Domain truth: authentication enforcement, authorization, durability, provider isolation, ledger and reconciliation                                                                                                                                                                                            |
| Doctrine                         | [API](../architecture/API.md), [providers](../platform/PROVIDERS.md), [ledger and reconciliation](../financial/LEDGER_AND_RECONCILIATION.md), [canonical balances](../financial/CANONICAL_BALANCES.md), [capabilities](../platform/CAPABILITIES.md)                                                            |
| Routes                           | About 90 `/v1` method and path handlers (69 distinct static paths plus pattern routes), dispatched from `app.ts`, `financial-routes.ts`, `allocation-routes.ts`, `investment-orders.ts`, `thesis-routes.ts`, `thesis-revealed-routes.ts`, `admin-routes.ts`. Provider ingress `/v1/webhooks/{stripe,circle,alchemy}`. |
| Shared dependencies              | `@neptlium/config` (`tsconfig` only)                                                                                                                                                                                                                                                                          |
| Authentication and authorization | Verifies Supabase access tokens; resolves stable principals; enforces ownership, roles, policy and the financial authority chain                                                                                                                                                                              |
| Environment names                | Read in `apps/api/src/config.ts`. Runtime: `NODE_ENV`, `VERCEL_ENV`, `VERCEL_GIT_COMMIT_SHA`, `API_BUILD_ID`, `API_HOST`, `API_PORT`, `API_LOG_LEVEL`, `API_ALLOWED_ORIGINS`, `NEPTLIUM_PRODUCT_HEALTH_TARGETS`, `WEBHOOK_TOLERANCE_SECONDS`. Supabase: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_ANON_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. Execution flags: `ENABLE_MAINNET`, `ENABLE_WALLET_PROVISIONING`, `ENABLE_CRYPTO_DEPOSITS`, `ENABLE_CRYPTO_WITHDRAWALS`, `CIRCLE_LIVE_EXECUTION_ENABLED`. Circle: `CIRCLE_API_KEY`, `CIRCLE_ENTITY_SECRET`, `CIRCLE_ENVIRONMENT`, `CIRCLE_WALLET_SET_ID`, `CIRCLE_LIVE_CAPABILITY_VERIFIED`, `CIRCLE_WEBHOOK_API_KEY`, `CIRCLE_WEBHOOK_ENVIRONMENT`, `CIRCLE_WEBHOOK_SUBSCRIPTION_ID`. Alchemy: `ALCHEMY_API_KEY`, `ALCHEMY_RPC_URL`, `ALCHEMY_ENVIRONMENT`, `ALCHEMY_WEBHOOK_ID`, `ALCHEMY_WEBHOOK_SIGNING_KEY`, `ALCHEMY_PRODUCTION_CAPABILITY_VERIFIED`. Stripe: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_WEBHOOK_ENVIRONMENT`. All server-only; doctrine in [environment](ENVIRONMENT.md). |
| Preview isolation                | `assertPreviewIsolation` in `apps/api/src/config.ts` refuses to start a Preview unless it uses the Dev Supabase project, explicit `*.vercel.app` origins, no live execution flag and no production provider environment                                                                                     |
| Tests                            | 61 Node files run by `test` (324 cases); 48 execute compiled modules from `dist`; the other 13 run migrations in embedded PGlite or assert on source and SQL text. `supabase/test`: 5 contracts and 3 PostgreSQL 17 fixtures in CI.                                                                                                                     |
| CI                               | `ci.yml` `validate-stripe-ingress` and the three fixture jobs; `platform-core-validate.yml`                                                                                                                                                                                                                    |
| Deployment target                | Vercel `neptlium-api`; `framework: null`; `@vercel/node` builds for `api/index.js` and `api/stripe-webhook.js` from `dist`; no ignore step (asserted by `apps/web/test/vercel-topology.test.mjs`)                                                                                                             |
| CURRENT                          | Circle wallet provisioning always refuses and Circle transfer submission always refuses (`circle.ts`). `POST /v1/treasury/transfers` always returns 503 because no caller sets `transferRequestEnabled`. 24 of 77 source modules are not reachable from any runtime entry (`server.ts`, `serverless.ts`, `stripe-serverless.ts`); these tested libraries include `reconciliation.ts`, `workers.ts`, `withdrawal-lifecycle.ts`, `allocation-execution.ts`, `alchemy-inbox-consumer.ts`, `webhook-completion.ts`, `treasury.ts`, `execution/*` and `payments/*`. |
| TARGET                           | Reconciliation, workers and lifecycle libraries wired to reviewed runtime entries behind capability gates; provider evidence promoted only through validation, posting, settlement and reconciliation                                                                                                         |
| Release gates                    | `validate-stripe-ingress` and platform-core PASS; every migration the build needs is applied, authorized and present on `main` ([migration history](#migration-history)); `/v1/health` reports the released `build_id`, `database: ready`; capability states match configuration evidence; NEA-01 (BLOCKED). |
| Release coupling                 | Schema is applied separately and before the API build that needs it. Before rollback, confirm the last known good build runs against the current schema (the served `4ff9b49c` predates migrations `20261202090000` and `20261206120000`, both applied).                                                     |

### docs

| Field                            | Contract                                                                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Ownership boundary               | Developer and platform documentation for developers and integration teams                                     |
| Routes                           | `/` only                                                                                                       |
| Shared dependencies              | `@neptlium/ui` (`brand.css` only); `@neptlium/types` declared, unused                                          |
| API contracts                    | Links to `GET /v1/platform/capabilities`, `/v1/health`, `/v1/status`, `/v1/version`; no runtime calls          |
| Authentication and authorization | None                                                                                                           |
| Environment names                | None                                                                                                           |
| Tests                            | 1 Node file, 3 cases, source-text only                                                                         |
| CI                               | `product-family-validate.yml`                                                                                  |
| Deployment target                | Vercel `neptlium-docs`; workspace `buildCommand`; turbo-affected ignore step                                   |
| CURRENT                          | One static page with a hand-copied capability table (`capabilityRows` in `apps/docs/app/page.tsx`)              |
| TARGET                           | Capability content derived from the API capability contract rather than copied                                 |
| Release gates                    | product-family PASS; capability table matches `/v1/platform/capabilities` at release; no claim of an authenticated API console; NEA-01 (BLOCKED) |

### status

| Field                            | Contract                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Ownership boundary               | Platform availability for customers, operators and integrators                                              |
| Routes                           | `/` only                                                                                                     |
| Shared dependencies              | `@neptlium/ui` (`brand.css` only); `@neptlium/types` declared, unused                                        |
| API contracts                    | None                                                                                                         |
| Authentication and authorization | None                                                                                                         |
| Environment names                | None                                                                                                         |
| Tests                            | 1 Node file, 2 cases, source-text only                                                                       |
| CI                               | `product-family-validate.yml`                                                                                |
| Deployment target                | Vercel `neptlium-status`; workspace `buildCommand`; turbo-affected ignore step                               |
| CURRENT                          | One static page: "Status data unavailable", no incident history, no backend                                  |
| TARGET                           | A reviewed status source with incident states                                                                |
| Release gates                    | product-family PASS; renders unknown availability; never implies live health; NEA-01 (BLOCKED)               |

## Membership catalogue

**TRANSITION.** Membership catalogue values are duplicated across two open PRs: `apps/api/src/membership-catalog.ts` in #225 (head `abf9a93b`) and `packages/config/membership-catalog.ts` in #258 (head `5920a676`). Neither is on `main`.

**TARGET.** One authority in the shared package, with the API serving a projection of it; the API never holds a second copy. Entitlement semantics remain pending owner approval in #252 and must not be implemented as live entitlements before that approval.

## Release lifecycle

Every application follows [Deployment](../operations/DEPLOYMENT.md) release and rollback. In order: approved requirements, verified base, bounded change, automated checks, Preview validation, independent acceptance ([NEA-01](GITHUB_GOVERNANCE.md), currently BLOCKED), explicit production authorization, deployment, custom-domain and served-SHA verification, live functional checks, observation, and evidence recorded here or in the owning document. A merge is not a release, and a READY deployment is not functional or financial acceptance.

Each application releases independently when its own gates above are met. The only cross-application couplings are: app and admin depend on the API routes they call; the API depends on the schema; shared-package changes require verification in every consumer.

Rollback for any Next.js application is promotion of its last known good production deployment in its Vercel project, after confirming that deployment runs against the current schema. Database recovery follows only the reviewed procedure in [database](../../supabase/README.md).

## Known gaps

**TARGET**, each a separate reviewed change:

- **Migration drift.** Merge #225 unmodified (see [migration history](#migration-history)).
- **Deployment provenance.** Read and record served deployments from Vercel; until then every non-API deployed revision is UNKNOWN.
- **API release.** The served API is 172 commits behind `main` and lacks API-side admin AAL2 enforcement.
- **Independent review.** Provision the five NEA values so NEA-01 can run.
- **Dependency-aware CI.** `ci.yml` runs fixed jobs on every PR; `@neptlium/lib`, `@neptlium/design-system` and `@neptlium/config` have no lint in CI; no shared package has tests; most UI tests are source-text assertions.
- **Ignore-step consistency.** app and admin use a path-list `git diff`; the other Next.js applications use `turbo query affected`.
- **Action pinning.** Only `codex-engineering.yml` (14 of 23 `uses`) and `rea-connectivity.yml` pin actions by SHA.
- **Unintended workflow.** Remove `nextjs.yml` (prepared in a separate PR).
- **Database advisors.** Assign owners for the three Supabase advisor findings.
- **Stale current-authority statements owned by open PRs.** [Security findings](../platform/SECURITY_FINDINGS.md) still says `20261202090000` has not been applied (open #253 edits that file); [database](../../supabase/README.md) and [environment](ENVIRONMENT.md) are edited by open #225. Correct them in those PRs or after they merge.

## Evidence for this baseline

| Check                                                                                       | Result  | Scope and limitation                                                                                         |
| ------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------ |
| Source inspection of workspaces, `vercel.json`, workflows and tests at `dbf2c78f`            | PASS    | Read-only; test counts are textual counts of `test(`/`it(` calls, not execution results                     |
| API runtime reachability (static import graph from the three runtime entries)               | PASS    | Static `import` analysis only                                                                                |
| SHA-256 of the #225 migration file at `abf9a93b`                                            | PASS    | Equals `d79a7686...`; the recorded-statement hash was read from Supabase read-only                          |
| Public HTTP probes and `/v1/health`                                                         | PASS    | Unauthenticated GET only                                                                                     |
| Supabase migration lists, row counts, advisors                                              | PASS    | Read-only, 2026-12-10                                                                                        |
| Codex Engineering Runner run history                                                        | PASS    | Read-only GitHub Actions history                                                                             |
| Vercel project settings, aliases and deployed revisions                                     | BLOCKED | No Vercel credential                                                                                         |
| Workspace typecheck, lint, test and build                                                   | NOT RUN | Documentation-only change                                                                                    |
