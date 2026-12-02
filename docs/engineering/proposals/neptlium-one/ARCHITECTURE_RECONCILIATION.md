# Neptlium One: Supabase-first architecture reconciliation

Status: **PROPOSAL, pending executive approval.** This document is not current authority. Nothing here changes `AGENTS.md`, `docs/README.md` subject authority, migrations, provider configuration or production state. Each section separates **CURRENT** (verified), **TRANSITION** and **TARGET**.

- Baseline: `origin/main` `32dd266d` (2026-12-02).
- Live evidence: read-only SQL and advisor reads against Supabase `Neptlium` (`udghxwlhztwxvkjaefjh`, production) and `Neptlium Dev` (`ntbaoylcrwkowqqvzkno`) on 2026-12-02; public HTTP reads of the eight domains.
- Directive: "Master Executive Architecture & Product Directive: Supabase-First Platform, Family Treasury, Unified Neptlium One Command Centre".

## Validation truth

| Check | Result |
| --- | --- |
| Production and Dev: migrations, tables, RLS flags, policies, grants, definer functions, storage, advisors (read-only SQL) | PASS |
| Production and Dev policy parity (`pg_policies` digest) | PASS: identical, 63 policies |
| Production and Dev grant parity | Drift on one table: Dev `audit_logs` grants SELECT/INSERT/UPDATE to `authenticated`; production grants none |
| Principal id equals `auth.users.id` for every active subject | PASS: production 4/4, Dev 5/5 |
| Source inspection of `apps/*`, `apps/api/src`, `supabase/migrations`, tests | PASS (inspection only) |
| Vercel project, team and environment inspection | BLOCKED: no Vercel access in this execution context |
| Repository secrets and variables | BLOCKED: HTTP 403 |
| Builds, tests, RLS fixture proofs | NOT RUN |

## 1. Architecture

```mermaid
flowchart TB
  subgraph Products
    CAP[apps/app Capital]
    TRS[apps/treasury Family Treasury]
    PAY[apps/pay Pay]
    ONE[apps/admin Neptlium One]
  end
  subgraph Supabase
    AUTH[Auth with MFA]
    PG[(Postgres with RLS, views, RPCs)]
    ST[Storage]
    AUD[(platform_audit_events)]
  end
  API[apps/api privileged boundary]
  CAP -- ordinary reads and writes under RLS --> PG
  TRS -- ordinary reads and writes under RLS --> PG
  PAY -- permitted records under RLS --> PG
  CAP & TRS & PAY & ONE --> AUTH
  CAP & TRS & PAY -- financial execution, provider, identity --> API
  ONE -- privileged reads and actions --> API
  API --> PG
  API --> AUD
  API --> GH[GitHub API and Apps]
  API --> VC[Vercel API]
  API --> RS[Resend]
  API --> PRV[Stripe, Alchemy]
  GH --> GHA[Actions: one engineering runner]
  GHA --> OAI[OpenAI and Codex]
```

TARGET rules:

1. Customer applications read and write ordinary records directly through `@supabase/ssr` with the user session. Policies key on `public.current_authenticated_principal_id()`, which also fails closed for suspended or retired principals. Bare `auth.uid()` does not.
2. `apps/api` keeps financial execution, provider calls, webhooks, identity verification, cross-tenant administration, capability truth and every secret.
3. Neptlium One stays API-backed. Admin data is cross-tenant and service-role only by design; widening RLS to admin roles would enlarge the browser attack surface.
4. Temporal is deferred. Durable state is Postgres; waits are expiry columns; release gates are GitHub Environments; jobs are GitHub Actions.

Constitution impact: `AGENTS.md` describes API as the owner of "authentication enforcement, authorization" and the app test suites (`apps/app/test/api-boundary.test.mjs`, `identity-supporting-product-api-contract.test.mjs`) assert no direct Supabase table access. Adopting this architecture requires amending `AGENTS.md` and those tests in the same reviewed change as the first direct-access move. That amendment is the first implementation PR, not this document.

## 2. Application data access classification

CURRENT: no product application reads or writes Supabase tables. All four use Supabase for authentication only. `apps/app` and `apps/admin` call `apps/api`; `apps/treasury` and `apps/pay` are static. `apps/api` uses the service-role key for all database access except the five treasury-destination RPCs.

| Application | Direct Supabase (TARGET) | `apps/api` (retain) | Undecided |
| --- | --- | --- | --- |
| Capital `apps/app` | Account context (`profiles`, `user_roles`), account settings, onboarding draft read and save, notifications list, notification mark-read (through a column-scoped RPC), documents list and signed URL, thesis reads | Profile update (legal-name lock depends on verification state), onboarding completion, account provisioning, identity verification, canonical balances, funding intents and deposit instructions, capabilities, transfers, allocation transitions, thesis propose and evaluate | Capital activity (legacy `wallet_transactions`), activity-backed `customer/overview` (called by `getAuthenticatedProductBootstrap`; returns the latest five `wallet_transactions` rows, so its activity read must be preserved or replaced before retirement), constant-only `portfolio`, `allocation` (retire), funding and transfer reads (need invoker views that hide idempotency and destination fields) |
| Treasury `apps/treasury` | Family overview, membership list, goals, declared contributions, beneficiary records visible to the caller, notification reads | Invitation email delivery, any provider-linked balance, any regulated operation | Family document storage (needs bucket design) |
| Pay `apps/pay` | Authenticated payer history, once a canonical Pay record exists | Payment intent creation, public invoice lookup by token, provider checkout, webhooks | None today: the app has no data |
| Neptlium One `apps/admin` | Session identity only | Every operational read and action | None |

Moves that also lose API-side controls (request id audit, IP rate limit, client idempotency key, TypeScript validation) must restate those controls as database constraints or RPC checks before moving.

## 3. Supabase RLS and policy gap report

CURRENT, verified in production and identical in Dev:

- 86 public tables, all with RLS enabled; 63 policies; 45 tables have RLS with no policy (service-role only, correct for financial tables).
- 33 tables grant `anon` and `authenticated` full `SELECT, INSERT, UPDATE, DELETE`; RLS is the only barrier. Default privileges grant browser roles `ALL` on new tables. An event trigger, `rls_auto_enable`, enables RLS on new tables, which reduces but does not remove the risk.
- Storage: one private bucket, `documents`, read-own by first folder segment.
- Advisors: 7 `SECURITY DEFINER` functions executable by `authenticated` (treasury-destination control plane; each asserts `super_admin`), leaked-password protection disabled, 51 `auth_rls_initplan`, 10 multiple-permissive-policy warnings, 47 unindexed foreign keys.
- `user_roles` is safe from self-assignment: there is no browser insert or update policy.

Gaps, ordered by severity. None of the affected legacy tables is used by application code, and each holds 0 production rows today.

| ID | Table | Finding | Severity | Remedy (forward migration) |
| --- | --- | --- | --- | --- |
| G1 | `transfer_aliases` | Owner may insert or update any column, including `verified_at`; verified rows, with `destination`, are readable by everyone including `anon` | High | Revoke browser grants and drop write policies; retire table after dependency check |
| G2 | `withdrawal_addresses` | Owner may self-set `verified_at` on withdrawal destinations | High | Revoke browser writes; retire after dependency check |
| G3 | `aliases` | `Anyone can read aliases` exposes `user_id` to alias mapping to `anon` | Medium | Drop public read; retire |
| G4 | `user_deposit_intents` | Owner may insert `status` and `expected_amount` | Medium | Revoke browser writes; retire |
| G5 | `trusted_devices` | Owner may insert and update device rows, which Admin shows as security evidence | Medium | Writes only through auth hook or API; Admin labels as user-reported |
| G6 | `notifications` | Update policy allows every column; owner may insert self-notifications | Medium | Column grant on `read_at` or a mark-read RPC; drop insert policy |
| G7 | `organizations` | Owner update policy allows every column | Medium, blocks Family | Revoke browser update before any authority-bearing column (for example `kind`) is added |
| G8 | 33 tables | Browser `INSERT/UPDATE/DELETE` grants rely solely on RLS; default privileges grant `ALL` | Medium | Revoke unused browser privileges; change default privileges |
| G9 | `strategies`, `risk_scores`, `yields`, `leads` | Legacy write paths (`strategies_update_own`, public `leads` insert) | Low | Review with legacy retirement |
| G10 | All owner policies | `auth.uid()` evaluated per row (51 initplan warnings); duplicate `profiles` select policies | Low | `(select public.current_authenticated_principal_id())` in rewritten policies |
| G11 | Auth | Leaked-password protection off; 0 verified MFA factors | Medium | Enable (configuration, needs authorization); MFA enforcement for Admin |

Required before any direct-access move: G1 through G8 closed, a disposable PostgreSQL 17 proof in the style of `.github/workflows/isolated-rls-proof.yml` covering cross-user and cross-family reads by guessed identifiers, and a Dev apply before production.

## 4. API endpoint classification

Full route inventory with tables and line references lives in the reconciliation PR description. Summary:

| Class | Endpoints |
| --- | --- |
| Retain, privileged | Health, version, status, capabilities; account provision, onboarding completion, identity verification, profile update; funding capabilities, funding intent creation, deposit instructions, transfer capabilities, transfer creation; canonical balances; allocation authorize, model, plan, cancel; thesis propose, evaluate, revealed compute; all webhooks; all `/v1/admin/*` |
| Move to direct Supabase (after RLS gate) | `GET /v1/account/context`, `GET /v1/account/settings`, `GET` and `POST /v1/account/onboarding-draft`, `GET /v1/notifications`, `POST /v1/notifications/:id/read`, `POST /v1/notifications/read-all` (through RPC), `GET /v1/documents`, `POST /v1/documents/:id/download`, thesis reads |
| Move with new invoker view | `GET /v1/funding/intents/:id`, `GET /v1/funding/activity`, `GET /v1/treasury/aliases`, `GET /v1/treasury/transfers`, `GET /v1/treasury/transfers/:id` |
| Undecided | `GET /v1/account/status`, `GET /v1/capital-activity`, allocation reads and drafts, thesis derived views, `POST /v1/treasury/aliases`, drift decisions |
| Retire after caller check | `/portfolio`, `/allocation`, `/treasury`, `GET /v1/capital-account/state` (constant or superseded, no or replaceable callers); `GET /v1/customer/overview` only after the App bootstrap's activity read (`listCustomerActivity`, latest five `wallet_transactions` rows) is preserved through `GET /v1/capital-activity` or its direct-access replacement |

## 5. Family Treasury domain and permission model

CURRENT: `apps/treasury` is a static organizational shell. No family, goal, invitation, contribution or beneficiary schema exists. `organizations` has no `kind`; `organization_memberships` exists (service-role only, roles `owner, admin, approver, operator, viewer, auditor`) but has no write path; `platform_owners` and `platform_audit_events` exist. `PLATFORM_INTEGRATION.md` already plans a Family workspace (TRS-04) after ownership and membership (TRS-03).

TARGET reuse:

- A family is an `organizations` row with `kind = 'family'` and a `platform_owners` row with `owner_type = 'organization'`.
- Membership is `organization_memberships`, with the role check extended and a trigger restricting family roles to family organizations.
- Every membership and permission change appends to `platform_audit_events`.

Genuinely new records: `family_invitations`, `family_goals`, `family_goal_contributions`, `family_beneficiaries`, and `organization_member_permissions` (explicit grants beyond role defaults). No new service, application or database.

Role defaults. Beneficiary and next-of-kin are records, not logins.

| Permission | Owner | Co-owner | Adult | Contributor | Guardian | Read-only | Authorized operator |
| --- | --- | --- | --- | --- | --- | --- | --- |
| View family overview | yes | yes | yes | own goals | wards' goals | yes | yes |
| Create and edit goals | yes | yes | grant | no | wards' goals | no | grant |
| Declare contribution | yes | yes | yes | yes | yes | no | yes |
| Invite and remove members | yes | yes | no | no | no | no | no |
| Change permissions | yes | grant | no | no | no | no | no |
| Manage beneficiaries | yes | grant | no | no | no | no | no |
| Initiate or approve financial operations | disabled | disabled | disabled | disabled | disabled | disabled | disabled |

Invariants:

- Membership or relationship never grants ownership, inheritance or withdrawal authority.
- A minor flag removes every execution permission regardless of role.
- Owner and co-owner require AAL2.
- Contributions are `declared` until provider evidence and, later, ledger reconciliation exist (`MODELED != EXECUTED`).
- Projections show stated assumptions and are labelled illustrative.

Family commands (create family, invite, accept, change role, grant permission) are `SECURITY DEFINER` RPCs bound to `current_authenticated_principal_id()` that write the change and its audit row in one transaction. Reads are direct under RLS through a `family_has_permission(organization_id, permission)` helper. Financial operations remain disabled and, when authorized, go through `apps/api`.

Blockers:

- The ledger account unique index excludes `platform_owner_id`, so family ledger accounts would collide. Contributions stay off-ledger until a reviewed fix.
- "Verified family owner" can only mean email-confirmed plus AAL2 today, because identity verification is disabled.
- `docs/product/TREASURY.md`, `HIERARCHY.md` and `packages/types/src/product-family.ts` describe a business treasury and need the executive repositioning recorded.
- Custody, pooled investment, trusts, minors' accounts and retirement products remain disabled pending legal structure and licensed providers.

## 6. PR reconciliation (#207 to #214)

| PR | Decision | Reason |
| --- | --- | --- |
| #207 Temporal worker | Defer | New Python runtime with no hosting, lockfile or workflow test; signal handler raises `ValueError`. Port its digest-binding and self-approval rules into the approvals RPC |
| #208 Audit writer | Retain, integrate first | `api_audit_events` is absent in production and Dev; every audited Admin route returns 503 today. Also fix `apps/api/src/supabase-repository.ts:529` |
| #209 Audit workspace | Retain after #208 | Validate `page`; stop audit reads writing audit rows; run Admin CI against `main` |
| #210 Product health | Revise | Replace hard-coded production probes with Vercel deployment state and `/v1/health`; cache |
| #211 MFA and owner | Split | Keep AAL2 enforcement. Replace the first-come grant keyed on `neptlium@gmail.com` with an executive-authorized grant by principal UUID |
| #212 Approval Centre | Retain as interim | Read-only aggregation; becomes the inbox front end in Phase 5 |
| #213 Overview | Fold into revised #210 | A probe failure currently fails the whole Overview |
| #214 Checkpoint doc | Do not merge | Move content to a PR description or task record; superseded by this proposal |

## 7. Unified intelligence engine

CURRENT: CEI audit has run 8 times; CEI-01C implementation and NEA review have never executed; NEI is documentation; REA (#203) installs the third-party package `rea-agents`; Runner V2 (#185) is a synthetic prototype. One account authored and merged #193, #202 and #206 without approving reviews. No check or review is required on `main`.

TARGET: one engine, `.github/workflows/codex-engineering.yml`, with four task types and one evidence schema.

| Capability | Task | Sandbox | Identity | Output |
| --- | --- | --- | --- | --- |
| NEI research and architecture | `nei` | read-only, web research | engine App (read) | Recommendation artifact |
| REA technical investigation | `rea` | read-only Codex | engine App (read) | Investigation artifact. Third-party `rea-agents` only after licence review |
| CEI implementation | `cei` | workspace-write | `neptlium-cei` GitHub App (contents and pull requests on branches only) | PR plus evidence |
| NEA assurance | `nea` | tool-free Responses API, trusted `main`, no candidate checkout | `neptlium-nea` GitHub App (checks write only), separate OpenAI project and key | Check run `NEA independent review` bound to repository, PR, head, base and diff digest |

Independence controls:

1. Distinct GitHub App and OpenAI key for NEA.
2. `main` ruleset requires the NEA check on the exact head and one approving review from a human who is neither PR author nor App.
3. Approvals are dismissed on push.
4. NEA output is advisory to the human decision and never self-merges.
5. Fix the two open NEA defects (retry artifact name, hard-coded issue #205) before the first run.

One `neptlium.evidence.v1` schema replaces the CEI binding, NEA attestation and Runner V2 checkpoint formats: repository, ref, head, base, diff digest, run, attempt, task, model and result digest.

Neptlium One dispatches tasks with `workflow_dispatch` and reads runs, artifacts and check runs through the GitHub API from `apps/api`.

## 8. Neptlium One implementation plan

| Area | Source of truth reused | Build in `apps/admin` and `apps/api` |
| --- | --- | --- |
| Executive overview | `/v1/health`, Vercel deployments, GitHub, approvals | Summary page, failure-isolated panels |
| Intelligence engine | GitHub Actions runs, artifacts, check runs | Task dispatch form, history, evidence viewer |
| Engineering and projects | GitHub repositories, branches, PRs, reviews, checks | Read-only lists through a read-only GitHub App |
| Independent assurance | NEA check runs and evidence artifacts | Findings, severity, reviewer identity, history |
| Approval Centre | `approval_requests` and `approval_decisions` (new, append-only decisions) | Inbox; each item shows action, requester, target, SHA or version, environment, evidence digest, independent review, risks, permissions, expiry, status |
| Production control | GitHub Environments with required reviewers; Vercel deployments, promote and instant rollback | Approve pending deployments through the deployment-review API; promote and rollback with evidence |
| Infrastructure visibility | Supabase Management API (advisors, migrations), Vercel, GitHub, OpenAI usage, Resend | Read-only panels; no stored copy of provider configuration |
| Audit and evidence | `platform_audit_events` | #209 workspace extended with approval and evidence links |

Approval binding: a decision records the exact SHA or version and the evidence digest. The executor re-reads the target and refuses when either differs (for example GitHub merge with `sha`, deployment review against the pending deployment id). The approver must differ from the requester and hold AAL2. Expiry fails closed.

## 9. Infrastructure reuse and duplication

| Capability | Reuse | Retire or consolidate |
| --- | --- | --- |
| Orchestration | GitHub Actions, Postgres state | Temporal (#207, deferred), Runner V2 (#185) |
| Audit | `platform_audit_events` and domain event tables | `api_audit_events` writes; `audit_logs` read-only legacy |
| Roles | `user_roles` (platform), `organization_memberships` (tenant) | `packages/lib` rbac hierarchy, App `requireRole("admin")` |
| Health | `/v1/health`, Vercel | Hard-coded probes in #210 |
| Capabilities | `apps/api/src/platform-capabilities.ts` | Admin and Docs hard-coded lists |
| Design | `@neptlium/ui` | `@neptlium/design-system` |
| Email | Supabase Auth with Resend SMTP; Resend from `apps/api` | Contradictory provider docs |
| CI | One workflow per surface | Duplicate Web and API jobs; Node 22 and 24 split |
| Providers | Stripe, Alchemy | Circle (retirement mandated, still configured) |

## 10. Security and migration risk register

| ID | Risk | Status | Mitigation |
| --- | --- | --- | --- |
| R1 | Admin audit writes fail (missing table): Admin unusable | Verified | #208 |
| R2 | No super administrator and no MFA factor in production | Verified | #211 split plus authorized grant |
| R3 | No required checks or reviews on `main`; author self-merge | Verified | Ruleset change (authorization) |
| R4 | Supabase GitHub integration is linked to production `main`; merging a migration may apply it to production | Integration verified; deploy setting unverified | Confirm setting before any migration PR merges; treat migration merge as production migration authorization |
| R5 | Supabase and Vercel ownership in former `Neptliumforge` organization | Supabase verified; Vercel blocked | Controlled transfer (authorization) |
| R6 | G1 to G8 RLS gaps | Verified | Hardening migration before any direct access |
| R7 | Production API build `4ff9b49c` is 110 commits behind `main` | Verified | Release after gates |
| R8 | Circle reported `configured` in production health | Verified | Retirement task (authorization) |
| R9 | Unbounded OpenAI spend | Documented | Separate projects with limits |
| R10 | `.mcp.json` points at unknown Supabase project `ayrgojoiprxyijeshika` | Verified (not in organization) | Correct or remove |
| R11 | Direct access loses API rate limit, request audit and validation | Design | Restate as constraints and RPC checks |
| R12 | Dev `audit_logs` grant drift | Verified | Align in hardening migration |

## 11. Sequenced implementation plan and effort

Effort is engineer-days. (H) marks steps that need separate executive authorization.

| Phase | Step | Effort |
| --- | --- | --- |
| 0 | This reconciliation; (H) ruleset, environment reviewers, Supabase deploy setting confirmation | 0.5 |
| 1a | RLS hardening migration G1 to G11 and R12 with PostgreSQL 17 proof; Dev apply; (H) production apply | 2 to 3 |
| 1b | Amend `AGENTS.md` and boundary tests; move account, settings, onboarding draft, notifications, documents to direct Supabase | 3 to 4 |
| 1c | Invoker views for funding and transfer reads | 2 to 3 |
| 2 | #208 plus follow-up; #211 MFA half; withdrawals governed-id fix; (H) owner grant by UUID; (H) Admin production environment | 3 to 4 |
| 3a | Family schema, RPCs, RLS proof; Dev apply; (H) production apply | 5 to 7 |
| 3b | Treasury family, goals, members, invitations, beneficiaries UI; Resend invitation email | 6 to 9 |
| 4 | GitHub App reads, Vercel and Supabase panels, intelligence engine page | 7 to 10 |
| 5 | Approvals schema and adapters; NEA identities and required check; deployment review and rollback | 9 to 13 |
| 6 | Consolidation: CI, packages, docs, legacy tables, branches; (H) Circle retirement | 4 to 6 |

Total: about 41 to 59 engineer-days.

## 12. Blockers and executive authorizations requested

1. GitHub: `main` ruleset (required checks, non-author review, stale-review dismissal) and required reviewers on `Production` environments.
2. Supabase: confirm GitHub integration production deploy behaviour; enable leaked-password protection; authorize Dev then production apply of the hardening migration.
3. Administrator: super administrator grant for one principal UUID, executed as a reviewed statement after MFA enrollment.
4. Vercel: access for verification; Admin production Supabase variables; ownership transfer from `Neptliumforge`.
5. Identities: creation of `neptlium-cei`, `neptlium-nea` and a read-only command-centre GitHub App; separate OpenAI project for NEA.
6. Resend: sending domain and Supabase Auth custom SMTP.
7. Product: record the Treasury repositioning to Family Wealth in the product hierarchy.
8. Retirement: Circle, legacy alias and withdrawal-address tables, PRs #185, #203 (unless licensed), #207 (park) and #214, and stale branches.
