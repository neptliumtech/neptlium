# Application delivery contracts

This document is the per-application delivery contract for the eight Neptlium applications. It gathers, for each application, what must be true to build, verify, release and recover it independently. It does not restate product, financial, identity or design doctrine: each contract links to the subject document that owns that doctrine, and that document wins when they differ.

The root [engineering constitution](../../AGENTS.md) and the nearest nested `AGENTS.md` still govern every change. `package.json` in each workspace is the command contract; `vercel.json` in each workspace is the build and ignore-step contract.

## Baseline, 2026-12-08

**CURRENT.** Verified against `main` at `71c921c3` with read-only commands. GitHub deployment records, the live hostnames and the Supabase migration history were read; Vercel project settings were not, because no Vercel credential was available.

| App                   | Vercel project      | Domain                                     | Latest GitHub production deployment record | Live probe                                                 |
| --------------------- | ------------------- | ------------------------------------------ | ------------------------------------------ | ---------------------------------------------------------- |
| [web](#web)           | `neptlium-web`      | `neptlium.com` (308 to `www.neptlium.com`) | `ef560ffa`, 2026-11-11, success            | 200 on `www`                                               |
| [app](#app)           | `neptlium-app`      | `app.neptlium.com`                         | `c2bd256e`, 2026-11-16, success            | 307 to `/auth/sign-in`                                     |
| [treasury](#treasury) | `neptlium-treasury` | `treasury.neptlium.com`                    | `6271c9e0`, 2026-10-24, inactive           | 307 to `/dashboard`                                        |
| [pay](#pay)           | `neptlium-pay`      | `pay.neptlium.com`                         | `6271c9e0`, 2026-10-24, inactive           | 200                                                        |
| [admin](#admin)       | `neptlium-admin`    | `admin.neptlium.com`                       | `4ef8e3a9`, 2026-10-21, failure            | 307 to `/dashboard`                                        |
| [api](#api)           | `neptlium-api`      | `api.neptlium.com`                         | `c2bd256e`, 2026-11-16, success            | `/v1/health` reports `build_id` `4ff9b49c`, database ready |
| [docs](#docs)         | `neptlium-docs`     | `docs.neptlium.com`                        | `6271c9e0`, 2026-10-24, inactive           | 200                                                        |
| [status](#status)     | `neptlium-status`   | `status.neptlium.com`                      | `6271c9e0`, 2026-10-24, inactive           | 200                                                        |

What this baseline establishes and what it does not:

- **GitHub deployment records are incomplete evidence.** The API serves `4ff9b49c` (merge of #189, 2026-11-28) while its latest GitHub production record is `c2bd256e`. "Inactive" and "failure" records do not identify the deployment serving an alias. The served deployment must be read from Vercel's alias API, as [Vercel](../operations/VERCEL.md) requires.
- **DNS** for `neptlium.com` is served by `ns1/ns2.vercel-dns.com`. All eight hostnames answer from Vercel over TLS issued by Let's Encrypt. CAA permits `letsencrypt.org`, `sectigo.com` and `pki.goog`.
- **Database.** Production Supabase (`Neptlium`) has exactly the 51 migrations on `main`, ending `20261202090000`. Dev Supabase (`Neptlium Dev`) has 50 and lacks `20261202090000`.
- **Not verified:** Vercel root directory, production branch, install command, Git connection, environment-variable presence and rollback targets for each project.

## Shared packages and impact

A change to a shared package must be verified in every consumer below. Declared-but-unused dependencies still trigger Vercel's ignore step, so they count as consumers for release planning.

| Package                   | Imported from source by                                                             | Declared by, unused         | CI that verifies the package itself                    |
| ------------------------- | ----------------------------------------------------------------------------------- | --------------------------- | ------------------------------------------------------ |
| `@neptlium/ui`            | admin, app, treasury, web; docs, pay and status import `styles/brand.css` only      | none                        | `vercel-ci.yml` `shared-ui` typecheck; consumer builds |
| `@neptlium/types`         | admin, app                                                                          | docs, pay, status, treasury | `product-family-validate.yml` typecheck and lint       |
| `@neptlium/lib`           | admin, app, treasury                                                                | none                        | typecheck inside `ci.yml` `validate-app` only          |
| `@neptlium/design-system` | admin, app (`utilities.css`)                                                        | none                        | none                                                   |
| `@neptlium/config`        | referenced by relative path from `tsconfig.json` in admin, api, app, lib, types, ui | none                        | none                                                   |

`apps/api` consumes no shared package. A `packages/**` change therefore does not require an API release, and an API change does not require any client release unless an API contract changes.

## Release lifecycle

Every application follows [Deployment](../operations/DEPLOYMENT.md) release and rollback. In order: approved requirements, verified base, bounded change, automated checks, Preview validation, independent acceptance ([NEA-01](GITHUB_GOVERNANCE.md)), explicit production authorization, deployment, custom-domain and served-SHA verification, live functional checks, observation, and evidence recorded here or in the owning document. A merge is not a release, and a READY deployment is not functional or financial acceptance.

Rollback for any Next.js application is promotion of its last known good production deployment in its Vercel project, after confirming that deployment runs against the current schema. Database recovery follows only the reviewed procedure in [database](../../supabase/README.md).

## Application contracts

Each contract uses the same fields. "Doctrine" links the subject document that owns purpose, scope, authorization and journeys in detail.

### web

| Field                            | Contract                                                                                                                                                                    |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose and users                | Public institutional marketing, brand, editorial and SEO for prospective customers, partners and the public. Not financial authority and not an engineering-status surface. |
| Doctrine                         | [Web contract](../../apps/web/AGENTS.md), [product constitution](../product/PRODUCT.md), [hierarchy](../product/HIERARCHY.md), [assets](../experience/ASSETS.md)            |
| Routes                           | About 62 App Router pages; taxonomy and indexing in `apps/web/lib/content/public-architecture.ts` (`ROUTE_POLICY`); permanent redirects in `apps/web/next.config.mjs`       |
| Required journeys                | Discover products and solutions; reach legal pages; reach sign-in and sign-up on `app.neptlium.com`; reach Treasury, Docs, Status and Pay                                   |
| Dependencies                     | `@neptlium/ui`                                                                                                                                                              |
| API contracts                    | None. No runtime API calls.                                                                                                                                                 |
| Authentication and authorization | None. Auth entry pages link to the customer application.                                                                                                                    |
| Environment                      | None required (`apps/web/.env.example`)                                                                                                                                     |
| Design                           | Most expressive mode of the [design system](../experience/DESIGN_SYSTEM.md); no independent tokens                                                                          |
| Verify                           | `pnpm --filter @neptlium/web typecheck`, `lint`, `test:node`, `test:unit`, `build`; Playwright in `web-preview-browser-qa.yml` and `web-dark-surface-qa.yml`                |
| CI                               | `ci.yml` `validate-web`, `product-family-validate.yml`, both web browser QA workflows                                                                                       |
| Vercel                           | `neptlium-web`; `buildCommand` `pnpm --filter @neptlium/web build`; ignore step `turbo query affected --packages @neptlium/web`                                             |
| Acceptance                       | Route inventory and redirects resolve; zero broken internal links; axe clean; no horizontal overflow at the Playwright viewports; no fabricated factual claims              |
| Open decisions                   | Apex versus `www` as canonical: `SITE.url`, canonical tags and the sitemap use the apex while the apex 308s to `www`                                                        |

### app

| Field             | Contract                                                                                                                                                                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Purpose and users | Authenticated individual customer application (Capital on `main`; #239 proposes the customer name Neptlium Wealth). Individuals and personal investors.                                                                                                                                                      |
| Doctrine          | [Capital](../product/CAPITAL.md), [identity](../platform/IDENTITY.md), [account boundaries](../product/ACCOUNT_BOUNDARIES.md), [Capital Account](../financial/CAPITAL_ACCOUNT.md), [funding](../financial/FUNDING.md)                                                                                        |
| Routes            | `(auth)/*` sign-in, sign-up, recovery and error pages; `auth/callback`, `auth/recovery`; `/onboarding`; `/dashboard/*` (overview, portfolio, invest, capital, capital-account, activity, deposit, allocation, research, documents, settings and others). `proxy.ts` protects `/dashboard` and `/onboarding`. |
| Required journeys | Sign up, confirm, sign in, recover password, sign out (local, other devices, global); onboarding; view portfolio and capital state with explicit unknown and unavailable states; create a funding intent where the API enables it                                                                            |
| Dependencies      | `@neptlium/ui`, `@neptlium/lib`, `@neptlium/types`, `@neptlium/design-system`                                                                                                                                                                                                                                |
| API contracts     | `/v1/account/*`, `/v1/customer/*`, `/v1/capital-account/*`, `/v1/funding/*`, `/v1/allocation/*`, `/v1/notifications*`, `/v1/documents*`, `/v1/investment-orders*`                                                                                                                                            |
| Authentication    | Supabase Auth only; the access token is sent to `apps/api` as a bearer token                                                                                                                                                                                                                                 |
| Authorization     | Server-owned in `apps/api`. Browser state and hidden controls are never authorization. Direct Supabase data access follows the customer data-access rule in [architecture](../architecture/ARCHITECTURE.md).                                                                                                 |
| Environment       | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `NEPTLIUM_API_URL`; server-only `NEPTLIUM_PREVIEW_API_BYPASS_SECRET`, `NEPTLIUM_SEC_USER_AGENT`. Preview builds fail unless bound to the Dev Supabase project (`apps/app/next.config.mjs`).                      |
| Design            | Operational mode of the [design system](../experience/DESIGN_SYSTEM.md) and [product experience](../experience/PRODUCT_EXPERIENCE.md)                                                                                                                                                                        |
| Verify            | `pnpm --filter @neptlium/app typecheck`, `lint`, `test`, `build`                                                                                                                                                                                                                                             |
| CI                | `ci.yml` `validate-app`                                                                                                                                                                                                                                                                                      |
| Vercel            | `neptlium-app`; framework build; ignore step is a path-based `git diff` over the app and its four shared packages                                                                                                                                                                                            |
| Acceptance        | Every journey above on a Preview bound to Dev; unknown is never shown as zero; provider-observed state is never shown as available or reconciled                                                                                                                                                             |

### treasury

| Field                            | Contract                                                                                                                                                    |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose and users                | Organizational Treasury for businesses, finance teams and treasury operators                                                                                |
| Doctrine                         | [Treasury](../product/TREASURY.md), [transfers](../financial/TRANSFERS.md), [account boundaries](../product/ACCOUNT_BOUNDARIES.md)                          |
| Routes                           | `/`, `/auth/sign-in`, `/onboarding`, `/dashboard/[[...section]]`; `proxy.ts` protects `/dashboard` and `/onboarding`                                        |
| Required journeys                | Sign in; organization onboarding; dashboard showing explicit unavailable organization context where durable membership or canonical projections are missing |
| Dependencies                     | `@neptlium/ui`, `@neptlium/lib`; `@neptlium/types` declared, unused                                                                                         |
| API contracts                    | `/v1/treasury/*` (owned by the API; Treasury has no API-origin consumer in source today)                                                                    |
| Authentication and authorization | Supabase Auth; membership, role and policy are server-owned                                                                                                 |
| Environment                      | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` read in source; `NEXT_PUBLIC_SITE_URL`, `NEPTLIUM_API_URL` declared                      |
| Verify                           | `pnpm --filter @neptlium/treasury typecheck`, `lint`, `test`, `build`                                                                                       |
| CI                               | `product-family-validate.yml`                                                                                                                               |
| Vercel                           | `neptlium-treasury`; `buildCommand` `pnpm --filter @neptlium/treasury build`; ignore step `turbo query affected --packages @neptlium/treasury`              |
| Acceptance                       | Sign-in and onboarding on Preview; no organization authority inferred from authentication alone                                                             |

### pay

| Field                            | Contract                                                                                                                |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Purpose and users                | Payment and collection presentation for public invoice and payment recipients. Presentation is not financial authority. |
| Doctrine                         | [Pay](../product/PAY.md), [payments](../financial/PAYMENTS.md)                                                          |
| Routes                           | `/`, `/i/[publicToken]` (validates token shape and renders unavailable execution)                                       |
| Required journeys                | Open a payment link and see an explicit unavailable state; no invoice lookup, collection or settlement                  |
| Dependencies                     | `@neptlium/ui` (`brand.css` only); `@neptlium/types` declared, unused                                                   |
| API contracts                    | None in source                                                                                                          |
| Authentication and authorization | None                                                                                                                    |
| Environment                      | `NEXT_PUBLIC_SITE_URL`, `NEPTLIUM_API_URL` declared; none read                                                          |
| Verify                           | `pnpm --filter @neptlium/pay typecheck`, `lint`, `test`, `build`                                                        |
| CI                               | `product-family-validate.yml`                                                                                           |
| Vercel                           | `neptlium-pay`; workspace `buildCommand`; turbo-affected ignore step                                                    |
| Acceptance                       | Both routes render; malformed tokens are rejected; no payment capability implied                                        |

### admin

| Field                            | Contract                                                                                                                                                                                                                                                                             |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Purpose and users                | Neptlium One internal operations: operator comprehension, risk visibility, governed control and auditability. Exact `super_admin` operators only.                                                                                                                                    |
| Doctrine                         | [Admin operations](../operations/ADMIN.md), [identity](../platform/IDENTITY.md), [security findings](../platform/SECURITY_FINDINGS.md)                                                                                                                                               |
| Routes                           | `(auth)/login`, `(auth)/mfa/challenge`, `(auth)/mfa/enroll`, `(auth)/unauthorized`; `(admin)/dashboard` and `allocations`, `capabilities`, `deposits`, `operations`, `security`, `transactions`, `users`, `users/[id]`, `withdrawals`. `proxy.ts` protects `/dashboard` and `/mfa/`. |
| Required journeys                | Sign in, MFA, executive overview with per-panel state, governed queues, user detail, audit evidence                                                                                                                                                                                  |
| Dependencies                     | `@neptlium/ui`, `@neptlium/lib`, `@neptlium/types`, `@neptlium/design-system`                                                                                                                                                                                                        |
| API contracts                    | `/v1/admin/*` through `executeAdminHttp`                                                                                                                                                                                                                                             |
| Authentication and authorization | Supabase Auth plus persisted API-side `super_admin`; a status mutation proves nothing about execution, settlement, posting or reconciliation. Server actions must accept same-origin callers only; #253 removes the customer-app origin from the allow-list.                         |
| Environment                      | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `NEPTLIUM_API_URL`; server-only `NEPTLIUM_PREVIEW_API_BYPASS_SECRET`                                                                                                                     |
| Verify                           | `pnpm --filter @neptlium/admin typecheck`, `lint`, `test`, `build`                                                                                                                                                                                                                   |
| CI                               | `ci.yml` `validate-admin`                                                                                                                                                                                                                                                            |
| Vercel                           | `neptlium-admin`; framework build; path-based `git diff` ignore step                                                                                                                                                                                                                 |
| Acceptance                       | Non-`super_admin` and unauthenticated access denied; every governed command audited                                                                                                                                                                                                  |
| Open                             | Latest GitHub production record is a failure; the served deployment must be confirmed in Vercel before any Admin release                                                                                                                                                             |

### api

| Field                            | Contract                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose and users                | Domain truth: authentication enforcement, authorization, durability, provider isolation, ledger and reconciliation. Consumed by app, admin and platform clients.                                                                                                                                                                         |
| Doctrine                         | [API](../architecture/API.md), [providers](../platform/PROVIDERS.md), [ledger and reconciliation](../financial/LEDGER_AND_RECONCILIATION.md), [canonical balances](../financial/CANONICAL_BALANCES.md), [capabilities](../platform/CAPABILITIES.md)                                                                                      |
| Routes                           | Plain Node service routed in `apps/api/src/app.ts`, `financial-routes.ts`, `allocation-routes.ts`, `investment-orders.ts`, `thesis-routes.ts`, `thesis-revealed-routes.ts`, `admin-routes.ts`. Public: `/v1/health`, `/v1/version`, `/v1/platform/capabilities`, `/v1/status`. Provider ingress: `/v1/webhooks/{stripe,circle,alchemy}`. |
| Required journeys                | Health and capability probes; principal resolution; governed commands with idempotency and audit; signed provider ingress that records evidence only                                                                                                                                                                                     |
| Dependencies                     | None from `packages/*`                                                                                                                                                                                                                                                                                                                   |
| Authentication and authorization | Verifies Supabase access tokens; resolves stable principals; enforces ownership, roles, policy and the financial authority chain                                                                                                                                                                                                         |
| Environment                      | Names in [environment](ENVIRONMENT.md); secrets server-only                                                                                                                                                                                                                                                                              |
| Verify                           | `pnpm --filter @neptlium/api typecheck`, `lint`, `test`, `vercel-build`; `supabase/test/*` contracts and PostgreSQL fixtures in `ci.yml`                                                                                                                                                                                                 |
| CI                               | `ci.yml` `validate-stripe-ingress` and fixture jobs; `platform-core-validate.yml`                                                                                                                                                                                                                                                        |
| Vercel                           | `neptlium-api`; `framework: null`, `@vercel/node` builds for `api/index.js` and `api/stripe-webhook.js`; no ignore step (asserted by `apps/web/test/vercel-topology.test.mjs`)                                                                                                                                                           |
| Acceptance                       | `/v1/health` reports the released `build_id` and `database: ready`; capability states match configuration evidence; no provider state promoted to canonical without reconciliation                                                                                                                                                       |
| Release coupling                 | Schema changes are applied separately and authorized before the API build that needs them. Confirm the last known good build runs against the current schema before rollback.                                                                                                                                                            |

### docs

| Field                            | Contract                                                                                                   |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Purpose and users                | Developer and platform documentation for developers and integration teams                                  |
| Routes                           | `/`                                                                                                        |
| Dependencies                     | `@neptlium/ui` (`brand.css` only); `@neptlium/types` declared, unused                                      |
| API contracts, auth, environment | None                                                                                                       |
| Verify                           | `pnpm --filter @neptlium/docs typecheck`, `lint`, `test`, `build`                                          |
| CI                               | `product-family-validate.yml`                                                                              |
| Vercel                           | `neptlium-docs`; workspace `buildCommand`; turbo-affected ignore step                                      |
| Acceptance                       | Content links resolve to the API capability endpoint and Status; no claims of an authenticated API console |

### status

| Field                            | Contract                                                                                                              |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Purpose and users                | Platform availability for customers, operators and integrators                                                        |
| Routes                           | `/`                                                                                                                   |
| Dependencies                     | `@neptlium/ui` (`brand.css` only); `@neptlium/types` declared, unused                                                 |
| API contracts, auth, environment | None; no status backend is configured                                                                                 |
| Verify                           | `pnpm --filter @neptlium/status typecheck`, `lint`, `test`, `build`                                                   |
| CI                               | `product-family-validate.yml`                                                                                         |
| Vercel                           | `neptlium-status`; workspace `buildCommand`; turbo-affected ignore step                                               |
| Acceptance                       | Renders unknown availability and no incident history until a reviewed status source exists; never implies live health |

## Known gaps

**TARGET**, each a separate reviewed change:

- **Dependency-aware CI.** `ci.yml` runs fixed jobs on every pull request with no path or `turbo` affected filter, and Treasury, Pay, Docs and Status are validated only by `product-family-validate.yml`. `@neptlium/lib`, `@neptlium/design-system` and `@neptlium/config` have no lint or build of their own.
- **Ignore-step consistency.** app and admin use a path-list `git diff`; web, treasury, pay, docs and status use `turbo query affected`.
- **Vercel settings evidence.** Root directory, production branch, install command and environment-variable presence per project must be read from Vercel and recorded in [Vercel](../operations/VERCEL.md).
- **Action pinning.** Most workflows pin actions by tag; only `codex-engineering.yml` and `rea-connectivity.yml` pin by SHA.
- **Independent acceptance.** NEA-01 fails closed until the `nea-review` identity is provisioned ([GitHub governance](GITHUB_GOVERNANCE.md)).
