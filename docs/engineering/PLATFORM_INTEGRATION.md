# Unified platform integration — CEI-01C

Status: TARGET governance; runtime certification outstanding. Baseline main a1fe593d7481131537e84f99e7feadbe8a34c1d8. All eight workspace manifests inspected; this does not certify deployment. Existing authority: [surfaces](../product/SURFACES.md), [API](../architecture/API.md), [deployment](../operations/DEPLOYMENT_ARCHITECTURE.md), [CI](CI.md).

| Workspace | Ownership | Target domain | Baseline limitation |
| --- | --- | --- | --- |
| web | Public corporate content | neptlium.com | Runtime not reverified |
| app | Capital customer experience | app.neptlium.com | Runtime not reverified |
| treasury | Organization experience | treasury.neptlium.com | Durable membership and projections require evidence |
| pay | Public payment presentation | pay.neptlium.com | Execution unavailable in documented baseline |
| api | Privileged domain and integration boundary | api.neptlium.com | Capability and durable operation gates apply |
| docs | Public developer contracts | docs.neptlium.com | Source-authored guide; contract generation unverified |
| status | Public operational evidence | status.neptlium.com | No verified monitoring backend in baseline |
| admin | Authorized operations | admin.neptlium.com | Runtime and operator authorization not reverified |

## Integration rules

Supabase Auth owns sessions; API owns principal resolution, authorization, tenant isolation, privileged domain operations and canonical financial projections. Ledger and durable database remain authoritative. No new direct privileged database clients in public surfaces. Reuse existing types, UI, lib and design-system packages; avoid cross-app imports and circular dependencies.

## Developer documentation

Docs must derive public versioned contracts from reviewed route implementations and schemas, with explicit public allowlisting. Cover quickstart, authentication, errors, rate limits, idempotency, webhooks, payments, treasury, security, versions, changelogs and migrations only where supported. Never publish private routes, secrets or unsupported SDK claims. Contract changes require consumer tests and documentation drift checks. Link Status and support.

## Operational transparency

Status must use independently collected sanitized external probes, not depend on API/database availability to render. Monitor verified public domains and applicable authentication, payment and email signals without customer data or privileged credentials. Distinguish operational, degraded, unavailable, maintenance, unknown and not monitored. Record observation timestamps, incident history and maintenance separately; calculate uptime only from sufficient real observations. Missing or stale evidence is unknown, not healthy. Monitoring implementation and hosting remain outstanding.

## Engineering impact and release

For every mission record changed workspaces, transitive package consumers, API contract changes, Docs/Status impact, environment and database compatibility, applicable tests, review and rollback. API/shared changes require affected consumer checks; use full workspace typechecks conservatively until dependency-aware selection is certified. Release only affected applications, in compatible order, through established protected controls. Record exact reviewed and integrated SHA, deployment ID, canonical domain, runtime/customer acceptance and previous known-good revision. Never infer runtime readiness from build success.

## Certification register

For each surface record source revision, build/typecheck/tests, security, accessibility, responsive/browser checks, API/auth integration, domain and environment isolation, monitoring, docs accuracy, deployment provenance and recovery. Use PASS/FAIL/BLOCKED/NOT RUN per gate; classify operational, partially operational, blocked, disabled or not implemented only from evidence. All runtime gates in this record are NOT RUN. Preserve Capital PR #192 and Web PR #191; coordinate rather than overwrite.

## Permanent executive mission registry — 2026-11-30

Canonical sequence; supporting API, Docs, Status, security and shared packages remain continuous. Executive authority is conditional on independent review, provider eligibility and protected release controls.

| Mission | Priority | Owner | Branch / PR | Last observed checkpoint | Next action |
| --- | --- | --- | --- | --- | --- |
| CEI-01C | P0 | Engineering | feat/cei-01c-governed-runner / #193 | 103e746a (before this update) | Harden publication, validate on hosted runner, independent review |
| CAP-UX-03 | P1 | app | feat/cap-ux-03-signature-experience / #192 | 170568b6587cb3169bbce533af2a8c3d5798ea85 | Complete rendered and authenticated acceptance |
| WEB | P1 | web | feat/web-institutional-reconciliation / #191 | 67cd47a4ded36e2fa6507732a931b180e5ff7e61 | Resolve assertions and certify corporate experience |
| PAY | P2 | pay, api | proposed feat/pay-stripe-collections; reconcile before creation | November 29 audit reported; refresh required | PAY-01 after P1 acceptance; documentation preparation permitted now |
| TREASURY / ADMIN | P3 | treasury, admin, api | reconcile existing work | NOT RUN | Verify membership, controls, reconciliation and operator authority |
| ECOSYSTEM | P4 | all eight | selective reviewed PRs | NOT RUN | Certify integration, monitoring and recovery |

All three current PRs were observed open and draft; no independent review or release certified by this record. Main observed protected at a1fe593d7481131537e84f99e7feadbe8a34c1d8. Each mission must update its checkpoint, dependencies, validation, review, blockers and release status before handoff. No automatic unbounded loops.

Capital acceptance: authoritative Available/Invested/Reserved and portfolio states, holdings, discovery, funding entry, activity, settings, support and complete Supabase Auth journey. Unknown valuation is not zero; pending is not invested. Web acceptance: seven approved solution divisions, institutional navigation, corporate narrative, sales and individual acquisition, original imagery, truthful claims, SEO and accessibility. Both require actual rendered evidence at 360/390/768/1024/1280/1440 px, applicable light/dark/system, keyboard, focus and reduced motion, WCAG 2.2 AA target.

Pay gates and ownership are defined in [Pay](../product/PAY.md); provider evidence belongs in [Providers](../platform/PROVIDERS.md). No live funding activation from this roadmap. Treasury and Admin must reuse stable principals, memberships, API policy and ledger; no administrative bypass. Maintain all five shared packages (config, design-system, lib, types, ui) with explicit ownership. Cross-domain sessions require reviewed mechanisms, not indiscriminate cookie sharing.

Release evidence must include exact reviewed and integrated SHA, CI, independent review, provider eligibility, financial correctness, rendered acceptance, documentation and monitoring, environment/domain/TLS, deployment ID, customer acceptance and compatible rollback. Production Supabase is live authority; isolated fixtures for mutating tests. No automatic release if any mandatory gate is missing.

## Superseding executive architecture — 2026-12-01

P0: CEI certification, Circle retirement, Capital #192 and Web #191 customer acceptance. P1: Pay, Treasury, Marketing and Commercial Intelligence. Supporting API, Docs, Status, Admin, security and shared packages remain continuous. Provider-first, cloud-native, production-first, reuse-first; isolated financial tests, no local terminal dependency. Circle is excluded from active and planned architecture; retirement must preserve immutable evidence and verify outstanding obligations before external removal. No new provider without justified need.

Treasury target: Family, Business, Organization and Institutional workspaces; scoped owner, administrator, guardian, trustee, treasurer, investment manager, approver, contributor, beneficiary and auditor roles. Relationship or membership never grants asset ownership. Minor, trust, custody and pooled investment capabilities remain disabled pending legal/provider authority. TRS-01 audit; 02 workspace; 03 ownership and membership; 04 family; 05 business/organization; 06 institutional; 07 reporting; 08 Capital/Pay; 09 ecosystem integration; 10 security and release.

Commercial mission: MKT-01A audit, B positioning, C distribution, D CRM/lifecycle, E partnerships, F editorial, G AI assistance, H revenue intelligence, I compliance, J certification. Reuse established tools; external communications and financial promotions require appropriate approval. Revenue is distinct from customer assets, deposits, volume and provider balances. Never require extra payment to release customer-owned funds.

Capital headline target PORTFOLIO BALANCE, with authoritative Available, Invested and Reserved; unknown remains unavailable. Web retains seven solution divisions and truthful capability disclosures. Core Web Vitals targets LCP <= 2.5s, INP <= 200ms, CLS <= 0.1; measure rather than infer.

Refreshed checkpoint: main a1fe593d7481131537e84f99e7feadbe8a34c1d8 protected; PR193 f1dd1fd5f1d6562311a5ae6acd15db156c61876a eight successful checks and one skipped; no reviews. PR192 validate-app failed; PR191 validate, validate-web and browser QA failed. No independent reviews on any of the three. Hosted CEI write certification NOT RUN. Circle path inventory on main includes apps/api/src/circle.ts, apps/api/src/circle-webhook.ts and archived migration supabase/archive/superseded/20260810120000_circle_provider_foundation.sql; content-wide and external dependency audit outstanding.

## NEI-01 integration

Apply the [NEI operating contract](NEI.md) across existing workspaces; reuse the existing registry and CEI runner. P0 customer release gates remain unchanged. Optional REA must not block unrelated releases. Record affected consumers, selected acquisition approach, validation, independent review and runtime evidence in the existing mission record.
