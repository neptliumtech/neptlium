# Neptlium One: architecture reconciliation and execution baseline

Status: **PROPOSAL, pending executive approval.** This document is not current authority. It does not change `AGENTS.md`, `docs/README.md` subject authority, migrations, provider configuration or production state. Sections separate **CURRENT** (verified), **TRANSITION** and **TARGET**.

- Baseline: `origin/main` `32dd266d` (2026-12-02), unchanged since the first reconciliation.
- Live evidence: read-only SQL and advisor reads against Supabase `Neptlium` (`udghxwlhztwxvkjaefjh`, production) and `Neptlium Dev` (`ntbaoylcrwkowqqvzkno`); public HTTP reads of the eight domains; GitHub API reads.
- Directive: "Master Executive Architecture, Product & Engineering Directive: Neptlium One, Unified Company Operating System". It supersedes the earlier directive on one point: **family wealth is an optional capability of Neptlium Wealth (`apps/app`), not of Treasury.** Treasury remains organizational finance.

## Validation truth

| Check | Result |
| --- | --- |
| Production and Dev schema, policies, grants, definer functions, storage, advisors (read-only SQL) | PASS |
| Production and Dev policy parity | PASS: identical 63 policies; grant drift on Dev `audit_logs` only |
| Principal id equals `auth.users.id` for every active subject | PASS: production 4/4, Dev 5/5 |
| Stripe fenced webhook functions (`*_provider_webhook_v2`) present | FAIL: absent in production and Dev |
| `api_audit_events` present | FAIL: absent in production and Dev |
| Vercel projects, teams, environments | BLOCKED: no Vercel access in this execution context |
| Repository secrets, variables, classic branch protection | BLOCKED: HTTP 403 |
| Builds, tests, fixture proofs | Run by CI on each implementation PR; not run locally |

## Execution baseline (2026-12-02)

| Item | State |
| --- | --- |
| `main` | `32dd266d` |
| Open PRs | 31 before this round; 35 after #216 to #219 |
| CI on `main` | All CI, Product Family and Auth Cutover runs succeed on `32dd266d` |
| `main` rulesets | `main-governance` (deletion only) and a Copilot review ruleset (`non_fast_forward`, `copilot_code_review`). No required status checks, no required human review, no bypass actors |
| GitHub environments | 19, all with 0 protection rules, including every `Production – *` |
| Admin | 9 pages, all API-backed; audit writes target a missing table (503); 0 `super_admin`; 0 verified MFA factors |
| API | Production build `4ff9b49c`, 110 commits behind `main` |
| Supabase | 50 migrations, 86 public tables with RLS; production linked to GitHub `main` |
| Vercel | BLOCKED |
| Engineering runner | 8 runs, all `audit` task; CEI implementation and NEA review have never executed |

## A. Architecture decision record

**Decision.** Neptlium keeps its eight applications, one Supabase platform, one privileged API and one command centre. No new application, database, API service, orchestration platform, agent framework or design system is introduced.

```mermaid
flowchart TB
  subgraph Customer products
    W[apps/app Neptlium Wealth]
    T[apps/treasury Neptlium Treasury]
    P[apps/pay Neptlium Pay]
  end
  ONE[apps/admin Neptlium One]
  subgraph Supabase
    AUTH[Auth with MFA]
    PG[(Postgres, RLS, views, RPCs)]
    ST[Storage]
    AUD[(platform_audit_events)]
  end
  API[apps/api privileged financial authority]
  W & T & P -- ordinary owner data under RLS --> PG
  W & T & P & ONE --> AUTH
  W & T & P -- balances, funding, transfers, orders, payments --> API
  ONE -- every operational read and action --> API
  API --> PG
  API --> AUD
  API --> GH[GitHub App]
  API --> VC[Vercel API]
  API --> RS[Resend]
  API --> PRV[Stripe, Alchemy]
  GH --> GHA[Actions: one engineering runner]
  GHA --> OAI[OpenAI]
```

| Layer | Responsibility | Never |
| --- | --- | --- |
| Supabase | Identity, ordinary owner-scoped records, organization and family membership, preferences, durable operational, approval and audit records | Browser access to financial authority or service-role credentials |
| `apps/api` | Canonical balances and ledger, financial transitions, orders and payments, provider integrations, webhooks, cross-tenant administration, approvals execution, reconciliation | A proxy for ordinary owner reads |
| Customer apps | Presentation; direct Supabase for ordinary owner data after the RLS gate; API for authority | Authorization from client state |
| Neptlium One | Operator comprehension and control through the API | Service-role or provider secrets in the browser |
| GitHub, Vercel, OpenAI, Resend | Source and review, hosting and rollback, intelligence, email | A second source of truth inside Neptlium |

Rules:

1. Direct-access policies key on `public.current_authenticated_principal_id()`, which fails closed for suspended or retired principals.
2. A direct path opens only after a reviewed migration and a disposable PostgreSQL 17 proof show owner, cross-user and cross-tenant behaviour.
3. Constitution change: `AGENTS.md` and the boundary tests (`apps/app/test/api-boundary.test.mjs`, `identity-supporting-product-api-contract.test.mjs`) currently assert API-only access. They are amended deliberately in the first PR that opens a direct path, never weakened to pass.
4. Temporal is deferred. Durable state lives in Postgres with expiry columns, release gates in GitHub Environments, jobs in GitHub Actions.

## B. Product responsibility map

| App | Domain | Customer | Responsibility | Shared dependencies |
| --- | --- | --- | --- | --- |
| `apps/app` | `app.neptlium.com` | Individuals | **Neptlium Wealth** (user-facing rename of Capital): overview, portfolios, research, thesis and allocation intelligence, planning, retirement and optional family goals, wallet views, funding and withdrawals where authorized | Supabase Auth, `apps/api`, `@neptlium/ui`, `@neptlium/types` |
| `apps/treasury` | `treasury.neptlium.com` | Businesses and organizations | Liquidity, positions, receivables and payables, counterparties, business payments, reporting, organization permissions and approval policy | Same; `organization_memberships`, `platform_owners` |
| `apps/pay` | `pay.neptlium.com` | Payers and merchants | Checkout, links, invoices, subscriptions, collection, payouts, stablecoin flows, history | Same; Stripe |
| `apps/admin` | `admin.neptlium.com` | Neptlium operators | Neptlium One command centre | `apps/api` admin routes; GitHub, Vercel, Supabase reads through the API |
| `apps/api` | `api.neptlium.com` | All products | Privileged financial authority | Supabase service role, providers |
| `apps/web` | `neptlium.com` | Public | Marketing; CEO-directed | `@neptlium/ui` |
| `apps/docs` | Docs | Developers | Documentation | |
| `apps/status` | Status | Public | Availability | `/v1/health` |

Wallet is a capability inside Wealth, Treasury and Pay. Observation, connectivity, custody, signing, transfer authorization and settlement stay distinct. Institutional is a future pillar with no application.

**Wealth rename.** The rename is user-facing only. It touches about 44 UI strings across 32 `apps/app` files, 14 test files, `packages/types/src/product-family.ts`, `docs/product/HIERARCHY.md` (naming rule 3 requires both in the same change) and the CEO-owned Web copy. It does not touch `/v1/capital-account/*`, `/dashboard/capital*`, `canonical_capital_balance_summary`, ledger identifiers or financial docs.

## C. Supabase and API data-access matrix

Authority key:
- **D**: direct Supabase under RLS, after the RLS gate.
- **A**: `apps/api`.
- **P**: provider required.
- **H**: human authorization required.
- **R**: authoritative for reconciliation.

| Record or operation | Owner app | Stored in | Access | Notes |
| --- | --- | --- | --- | --- |
| Profile read | Wealth, Treasury | `profiles` | D | Owner select exists |
| Profile update, legal name | Wealth | `profiles` | A | Legal-name lock depends on verification |
| Account settings, onboarding draft | Wealth | `profiles`, `user_roles`, `organizations`, `login_history`, `onboarding_drafts` | D | Draft write grant kept by #219 |
| Onboarding completion, provisioning | Wealth | definer RPCs | A | Writes account authority |
| Notifications list, mark read | All | `notifications` | D | `update (read_at)` only after #219 |
| Documents list, signed URL | Wealth | `documents`, storage | D | Verify path prefix equals principal |
| Thesis records | Wealth | `theses*` | D (reads), A (propose, evaluate) | Needs owner policies |
| Family goals, contributions, beneficiaries | Wealth | new owner-scoped tables | D reads, definer RPC writes | Declared, never ledger, until evidence |
| Organization membership | Treasury | `organization_memberships` | D read (new policy), A or RPC write | No write path exists today |
| Canonical balances | Wealth, Treasury | `ledger_*`, RPC | A, R | Contract v2 logic in API |
| Funding intents, deposit instructions | Wealth | `funding_intents`, `deposit_routes` | A (create), D candidate (read via invoker view) | P for deposit routes |
| Transfers and withdrawals | Wealth, Treasury | `transfer_executions`, reservations | A, P, H, R | Disabled today |
| Allocation policies and plans | Wealth | `allocation_*` | A | Authorization transitions |
| Investment orders | Wealth | none today | A, P, H, R | Unavailable |
| Payments, checkout, invoices | Pay | none today | A, P, R | Stripe |
| Webhooks | API | `provider_webhook_inbox` | A, P | Evidence, not canonical |
| Admin operations | Neptlium One | all | A, H for sensitive actions | Cross-tenant |
| Approvals, audit | Neptlium One | approvals tables, `platform_audit_events` | A, H | Append-only |
| Legacy aliases, withdrawal addresses, deposit intents | none | legacy tables | none | Contained by #219 |

## D. Neptlium One implementation plan

| Area | Reused source | Path | PR |
| --- | --- | --- | --- |
| Audit foundation | `platform_audit_events` | `apps/api/src/admin-repository.ts`, `supabase-repository.ts` | #208 |
| MFA | Supabase AAL2 | `apps/api/src/authentication.ts`, `admin-routes.ts`, `apps/admin/app/(auth)/mfa/*` | #218 |
| Withdrawal approvals | `approve_transfer_execution` | `apps/admin/app/(admin)/dashboard/withdrawals/*` | #217 |
| Audit workspace | #209 | `apps/admin` audit route | Rebase #209 on `main` after #208; reads must not write audit rows |
| Executive overview, product health | `/v1/health`, Vercel API | `apps/admin` overview | Revise #210 and #213 into one; isolate panel failures; freshness labels |
| Approval Centre | #212, new `approval_requests` and `approval_decisions` | `apps/api`, `apps/admin` | After #208, #218 |
| Engineering workspace | GitHub App (read) | `apps/api/src/github-*` | After governance |
| Deployments | Vercel deployments, promote and rollback | `apps/api/src/vercel-*` | BLOCKED on Vercel access |
| Infrastructure | Supabase Management API, advisors | `apps/api` | Read-only token |
| Projects and work | GitHub Issues and Projects | `apps/api` read | No new project database |
| Intelligence specialists | `codex-engineering.yml` task types | `.github/workflows`, `scripts/codex` | After #216 |

**Approval contract.** Each decision binds action, target, environment, exact SHA or resource id, requester, approver, evidence digest, reason, expiry, decision, execution result and audit id.
- The approver must differ from the requester and hold AAL2.
- The executor re-reads the target and refuses on any SHA, version, digest or expiry mismatch.

## E. Security and governance evidence

| Control | Current | Change |
| --- | --- | --- |
| Required checks on `main` | None | `main-ruleset.proposed.json` (H) |
| Human review | Not required | 1 approval, stale dismissal, last-push approval (H) |
| Production environments | 0 rules | Required reviewers on `Production – *` (H) |
| Admin MFA | None | #218 |
| Super admin provisioning | First-come email in #211 | UUID procedure in `docs/operations/ADMIN.md` (#218); grant (H) |
| Audit integrity | Writes fail | #208 |
| RLS weaknesses, definer functions | 11 gaps; treasury commands without MFA | #219 (production apply H) |
| NEA defects | 2 P1 | #216 |
| NEA independence | Shares OpenAI key and `GITHUB_TOKEN` with CEI; no head-SHA status | NEA GitHub App, separate key, required status `nea-01/independent-review` (H) |

**Identity conflict.** [code]smith publishes commits through the executive's GitHub account. Under `require_last_push_approval`, the executive therefore cannot approve PRs [code]smith authored. Agent work needs its own GitHub App identity (CEI) so the executive remains the independent human approver.

## F. PR reconciliation register

| PR | Head | Decision | Evidence |
| --- | --- | --- | --- |
| #207 Temporal | `9e287528` | Close or park | No demonstrated requirement; new runtime with no hosting |
| #208 Audit writer | `ae2dbd5d` | Retain; merge first | Both writers now target `platform_audit_events`; checks green on `b7fa9c84` |
| #209 Audit workspace | `3abdab1b` | Retain; retarget to `main` after #208 | Admin CI never ran on stacked base; reads write audit rows |
| #210 Product health | `120ff855` | Revise | Hard-coded probes per page load |
| #211 MFA and owner | `1b88dc12` | Close after #218 | Bootstrap keyed on `neptlium@gmail.com` |
| #212 Approval Centre | `a6bcbd92` | Retain as UI; rebase on #218 | Read-only aggregation |
| #213 Overview | `106056a9` | Fold into revised #210 | Probe failure fails whole page |
| #214 Checkpoint | `535a7d46` | Close | Content preserved here |
| #215 This proposal | branch head | Retain for decision | Documentation only |
| #216 NEA defects | `1d3b36ae` | Merge after review | Two P1 defects fixed |
| #217 Withdrawals | `d2e58725` | Merge after #208 | Governed queue only |
| #218 Admin MFA | `6f0d2ad6` | Merge after review | Replaces #211 MFA |
| #219 RLS containment | `e4fdc942` | Hold for migration authorization | Merging may apply to production |

## G. Product readiness register

Classes:
- **IMPL**: implemented end to end.
- **PART**: partial.
- **PROV**: provider configured, Neptlium execution not built.
- **PEND**: planned.
- **UNAV**: disabled or fail-closed.

No capability has repository evidence of legal authorization.

| Product | Capability | Class | Evidence |
| --- | --- | --- | --- |
| Wealth | Canonical balances read | IMPL (no producer posts to the ledger) | `financial-routes.ts:140-185`; 0 ledger postings |
| Wealth | Funding intents | IMPL | `financial-routes.ts:316-336`; gates default closed |
| Wealth | Deposit instructions | PART | No writer for `deposit_routes`; 0 routes |
| Wealth | Withdrawals and transfers | UNAV | `transferRequestEnabled` never passed |
| Wealth | Allocation modelling and authorization | IMPL; execution UNAV | `allocation-domain.ts:133-141` |
| Wealth | Thesis intelligence | IMPL in API, no UI; deterministic only | No model wired |
| Wealth | Company research (SEC EDGAR) | IMPL (stateless) | `apps/app/lib/company-intelligence.ts` |
| Wealth | Investment orders | UNAV | `investment-orders.ts:57-71`: `PROPOSED`, `purchasable: false`, `legalApproval: 'PENDING'` |
| Wealth | Identity verification | UNAV | 503 `identity_verification_not_enabled` |
| Wealth | Family goals | PEND | No schema |
| Treasury | Organization workspace | PART (shell; membership read library, no route) | `platform-context.ts` test-only |
| Treasury | Approvals, mandates, payments | PEND | `authority.organization_policy` planned |
| Pay | Checkout, invoices, links | PEND | Static app; no Stripe client |
| Pay | Stripe subscription webhooks | PART, fails at runtime | Fenced `_v2` functions absent in production; 0 inbox rows |
| Wallet | Alchemy observation | PROV | Ingress exists; consumer unscheduled; Base webhook reported inactive |
| Wallet | Custody and signing | UNAV | `execution/` domain only |
| Providers | Circle | PROV, retirement mandated | Health reports `configured` unconditionally (`circle.ts:32`) |
| Providers | Resend | Not integrated | Docs contradict (`PROVIDERS.md:93` vs `OPEN_SOURCE_REUSE.md:22`) |
| Providers | OpenAI | CI only | No product runtime |

**Investment gap.** Closing it requires, in order:
1. Offering authority: issuer, terms, jurisdictions, legal approval (H).
2. Eligibility and identity verification provider.
3. A cash-in path: deposit routes, fenced webhook SQL, an evidence-to-ledger consumer.
4. A custody and execution venue with a signing boundary.
5. Positions, valuation, statements and disclosures.

None of this is enabled by product copy or executive approval alone.

## H. Infrastructure simplification register

| Item | Classification | Dependency or risk |
| --- | --- | --- |
| Temporal (#207), Runner V2 (#185) | Unnecessary | None on `main` |
| `api_audit_events` writes | Obsolete | Removed by #208 |
| `audit_logs` | Legacy, read-only | Contained by #219 |
| Legacy alias, withdrawal-address, deposit-intent tables | Obsolete | Contained by #219; drop later (H) |
| `packages/lib/src/custody/*` | Dead code over contained RPCs; `provider-ready.ts` reports `ready: true` misleadingly | No importers |
| Role vocabularies (`packages/lib` rbac, `TreasuryRole`, `OrganizationRole`, `user_roles`) | Duplicated | Consolidate to `user_roles` (platform) and `organization_memberships` (tenant) |
| Capability lists (Admin, Docs, `CAPABILITIES.md`, `platform-capabilities.ts`) | Duplicated | API registry is authority |
| `@neptlium/design-system` vs `@neptlium/ui` | Duplicated | Move remaining consumers to `@neptlium/ui`, keep a re-export for one release, then remove |
| CI | Every job on every PR; Node 22 and 24 | Path-aware jobs with an aggregate required check |
| Circle | Retirement mandated | Health, asset registry and deposit gate still depend on it (H) |
| Stale branches (196) | Obsolete | Review before deletion (H) |

## I. Release readiness

Nothing in this round is releasable to production without the human authorizations below.

| Required authorization | For |
| --- | --- |
| Apply `main-ruleset.proposed.json` and environment reviewers | Governance |
| Confirm Supabase GitHub production deploy setting | Any migration merge |
| Dev, then production apply of #219 | RLS containment |
| `super_admin` grant by principal UUID | Admin access |
| Vercel access and Admin production variables | Deployment workspace, Admin release |
| NEA and CEI GitHub Apps, separate OpenAI key | Independence |
| Ownership transfer from `Neptliumforge` | Account control |
| API production release (`4ff9b49c` to `main`) | Runtime parity |

## Sequenced plan

| Priority | Work | Paths | Depends on | Approval |
| --- | --- | --- | --- | --- |
| P0 | #208, #218, #217, #216, #219 | above | #217 after #208 | #219 apply (H) |
| P0 | Governance ruleset, NEA identity | GitHub settings | none | H |
| P1 | #209 rebase; #210 and #213 revision; #212 rebase; approvals schema and executor | `apps/admin`, `apps/api`, `supabase/migrations` | P0 | Migration (H) |
| P1 | GitHub, Supabase reads; Vercel reads when access exists | `apps/api` | Tokens | H for tokens |
| P2 | First direct-Supabase surfaces (settings, onboarding draft, notifications, documents) with constitution amendment | `apps/app`, `AGENTS.md`, tests | #219 applied | Review |
| P2 | Wealth rename, family goals schema | `apps/app`, `packages/types`, `docs/product` | Executive naming record | Migration (H) |
| P3 | Fenced webhook SQL, deposit routes, evidence consumer, Circle retirement | `supabase/migrations`, `apps/api` | P0 | H |
| P4 | CI path-awareness, design-system consolidation, role and capability consolidation, branch cleanup | various | P0 to P2 stable | H for deletion |

Estimated effort: P0 3 to 5 engineer-days remaining (review and authorization bound), P1 15 to 20, P2 15 to 22, P3 15 to 25 excluding legal and provider lead times, P4 6 to 10.
