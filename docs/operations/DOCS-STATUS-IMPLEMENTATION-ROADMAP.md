# Developer Documentation and Public Status Implementation Roadmap

**Status:** Proposed implementation plan  
**Owner:** Neptlium platform engineering  
**Baseline:** `main` at `da9368e68f5ccb5eefe2747b8c036fc345b56165`  
**Scope:** `apps/docs`, `apps/status`, API contract documentation, public health reporting  
**Safety:** This plan does not authorize production configuration changes, deployments, migrations, provider calls, live financial operations, or changes to the Sovereign Mineral design system.

## 1. Objective

Turn the existing documentation and status foundations into dependable platform products:

- Developer Docs: the canonical, versioned, capability-accurate guide to integrating with Neptlium.
- Public Status: an evidence-driven view of public service availability, incidents, and scheduled maintenance.

Both surfaces must reflect verified system behaviour. Neither may imply that a feature, provider, financial operation, or deployment is ready merely because code, credentials, a UI, or a deployment exists.

## 2. Baseline findings

### Developer Docs (`apps/docs`)

The current Next.js application provides a single-page foundation with Start, Capabilities, Authority, Financial State, and API Safety sections. Capability labels are static in `apps/docs/app/page.tsx`. Existing tests protect capability-state wording, the shared API boundary, authority sequence, financial-state distinctions, and secret redaction.

Gaps to close:

- Static capability labels can drift from the API capability registry.
- No complete onboarding/quickstart path.
- No structured endpoint reference, schema examples, or error catalogue.
- No integration guides for authentication, webhooks, idempotency, retries, or reconciliation.
- No published versioning, changelog, deprecation, or compatibility policy.
- No tested sample application or safe sandbox walkthrough.

### Public Status (`apps/status`)

The current page intentionally reports status data unavailable, provider not configured, no published incident history, and no published maintenance schedule. It lists eight public service categories. Existing tests prevent fabricated uptime claims and disclosure of internal infrastructure details.

Gaps to close:

- No configured status data source or health-check ingestion.
- No service-specific status model or freshness semantics.
- No incident/maintenance publishing workflow.
- No persisted history or availability calculation.
- No clear separation between application reachability, provider health, and financial capability.

### Platform constraints

- The shared API at `api.neptlium.com` remains the single documented API boundary; do not invent Treasury- or Pay-specific API origins.
- Capability declarations are not authority grants. Provider credentials do not prove capability.
- Production deployment state does not prove functional readiness or financial execution authority.
- Provider TEST/LIVE identity remains separate from deployment environment.
- Public status must not expose internal service topology, secret names/values, provider credentials, private endpoints, database details, or security-control implementation.
- Preserve the existing Sovereign Mineral design system and shared UI conventions.

## 3. Workstream A — Developer Docs

### A1. Establish a single capability source of truth

**Work**
- Identify the canonical API capability registry and its response schema.
- Define a stable documentation-safe projection containing capability identifier, human-readable name, lifecycle state, public description, prerequisites, and last-verified metadata where available.
- Render the Docs capability table from that contract or a generated, version-controlled snapshot with explicit provenance.
- Fail closed when a capability is missing, unknown, stale, or contradictory; never default to Available.
- Keep sensitive internal capability evidence out of public output.

**Acceptance**
- Every displayed capability maps to a canonical identifier and an allowed state.
- No independently maintained hard-coded status table remains.
- Unknown states render as unavailable/unknown, never Available.
- Contract tests cover missing, unknown, stale, and contradictory values.
- Documentation and API capability responses agree for the same tested revision.

### A2. Developer onboarding and authentication

**Work**
- Add prerequisites, environment setup, first API request, and a minimal end-to-end integration.
- Explain authentication token acquisition, Authorization header usage, token validation, session expiry, and the distinction between authentication and authorization.
- Document organization membership and authority checks without implying that a valid session grants financial authority.
- Provide safe local/Dev setup instructions using placeholders only.

**Acceptance**
- A new developer can follow the guide against an approved non-production environment.
- Every example uses placeholders and contains no credentials or real customer data.
- Unauthorized, unauthenticated, expired-token, and wrong-tenant outcomes are documented and tested where practical.
- No production credentials or live financial operations are required for the quickstart.

### A3. API reference and contract examples

**Work**
- Generate or maintain endpoint documentation from the canonical route/schema source.
- Document method, path, authentication, required authority, request/response schemas, pagination, idempotency, rate limits, and error behaviour.
- Include representative success and failure examples.
- Document the platform capability endpoint and its semantics.
- Keep one canonical API origin.

**Acceptance**
- Every published endpoint exists in the selected API contract at the documented revision.
- Request/response examples validate against schemas or contract tests.
- No undocumented privileged route is presented as public.
- API origin references are consistent with `api.neptlium.com`.

### A4. Provider and event integration guides

**Work**
- Write separate integration guides for Stripe, Alchemy, and Circle only to the extent supported by implemented and reviewed contracts.
- Cover webhook signature verification, event identity, replay handling, idempotency, retries, ordering, duplicate delivery, and reconciliation.
- Distinguish provider observations from accepted internal records and canonical ledger state.
- Label incomplete or gated flows Beta, Planned, or Unavailable.

**Acceptance**
- Each guide links to the exact owning API/event contract and tested implementation.
- No guide implies that provider connectivity or credentials authorize execution.
- Duplicate, invalid-signature, replay, out-of-order, and retry scenarios are covered by tests or explicitly marked unverified.
- Financial examples preserve the distinction between submitted, settled, and reconciled.

### A5. Versioning, compatibility, and support

**Work**
- Define API versioning and compatibility policy.
- Add changelog and deprecation notices tied to releases.
- Document pagination, rate limits, request IDs, support/escalation and troubleshooting.
- Establish a review owner and update process for docs changes.

**Acceptance**
- Every API change classified as breaking/non-breaking with a documented compatibility outcome.
- Deprecated paths have replacement guidance and an announced removal policy.
- Changelog entries reference a release, PR, or approved change record.
- Docs review is part of the API change checklist.

## 4. Workstream B — Public Status

### B1. Define a safe public service model

**Work**
- Define stable public service IDs and public labels for the existing eight service categories.
- Define states such as Operational, Degraded, Partial Outage, Major Outage, Maintenance, and Unknown.
- Define source timestamps, freshness thresholds, and unknown/stale handling.
- Separate application reachability from dependency/provider health and financial capability.

**Acceptance**
- Every public state has an explicit source and freshness timestamp.
- Stale or missing telemetry becomes Unknown, not Operational.
- A provider incident cannot automatically imply a customer-facing financial capability is active or disabled without a reviewed mapping.
- Public labels do not expose private infrastructure identifiers.

### B2. Health signal ingestion

**Work**
- Inventory existing health endpoints and telemetry before adding new probes.
- Prefer read-only, low-impact checks with bounded timeouts and rate limits.
- Record probe identity, target service, observation time, result, and failure class.
- Do not execute payments, create wallets, mutate data, or invoke privileged workflows as a health check.
- Use a server-side ingestion boundary; never expose monitoring credentials to browser code.

**Acceptance**
- Each signal is read-only and has a documented owner, timeout, cadence, and failure policy.
- Health checks do not mutate customer or financial state.
- Failed, missing, and stale observations are distinguishable.
- Tests cover timeouts, provider errors, malformed observations, and stale data.

### B3. Incident and maintenance lifecycle

**Work**
- Define incident states: Investigating, Identified, Monitoring, Resolved.
- Define incident updates, affected services, severity, timestamps, and public summaries.
- Add scheduled maintenance records with start/end windows, affected services, and status.
- Provide an authenticated operator workflow with audit history and role checks.
- Require explicit human approval for public incident/maintenance publication.

**Acceptance**
- Every state transition is validated and auditable.
- Public publication is role-authorized and cannot be triggered by an untrusted provider payload.
- Incident history is immutable or versioned with actor and timestamp attribution.
- Maintenance is clearly distinguished from unplanned incidents.

### B4. Availability history and reporting

**Work**
- Define availability calculation windows and treatment of Unknown, maintenance, and partial service.
- Preserve raw observations and calculation version/provenance.
- Publish historical availability only after sufficient validated data exists.
- Avoid unsupported uptime percentages or claims.

**Acceptance**
- Every published metric can be reproduced from retained observations and a documented algorithm.
- Unknown intervals are not silently counted as healthy.
- Maintenance exclusions are disclosed and consistently applied.
- No historical metric appears before the minimum evidence window is met.

### B5. Public privacy and resilience

**Work**
- Review all public fields for topology, security, customer, and provider information leakage.
- Add caching and graceful degradation for the public page.
- Ensure status UI clearly reports last-updated time and data freshness.
- Preserve a safe static Unknown state when the backend is unavailable.

**Acceptance**
- Public responses contain only approved service names, states, summaries, timestamps, and incident details.
- No credentials, private URLs, database names, internal hostnames, or sensitive security details are exposed.
- Status backend failure does not break the marketing/docs sites.
- UI never converts missing data into an all-clear.

## 5. Cross-cutting engineering requirements

- Reuse shared design tokens and approved components; do not introduce an independent Docs/Status design system.
- Keep business logic out of presentation components.
- Add unit, contract, accessibility, and browser tests appropriate to each workstream.
- Include keyboard navigation, semantic headings, contrast, responsive layouts, and screen-reader labels.
- Add observability for the status ingestion path without logging secrets or customer data.
- Document data retention, access control, and incident publication authority before implementation.
- Use feature flags only where a safe staged rollout is necessary; flags do not replace authorization.
- Update repository architecture docs and ownership records as part of delivery.

## 6. Suggested delivery sequence

| Phase | Deliverable | Exit condition |
| --- | --- | --- |
| 0 — Discovery | Capability registry, API schemas, health endpoints, telemetry and operator-role inventory | Source-of-truth and ownership map reviewed |
| 1 — Docs integrity | Capability-driven Docs and contract checks | No static capability drift; unknown fails closed |
| 2 — Developer journey | Quickstart, auth, API reference and error catalogue | Non-production quickstart passes from a clean environment |
| 3 — Integration guides | Stripe/Alchemy/Circle event and reconciliation guides | Each guide tied to reviewed implementation evidence |
| 4 — Status foundation | Public service model, freshness rules, read-only signal ingestion | Stale/missing signals correctly render Unknown |
| 5 — Operations | Incident and maintenance lifecycle with audit and approval | Authorized operator workflow passes security tests |
| 6 — History and release | Reproducible availability metrics, browser QA, accessibility and security review | Independent acceptance passes; publication explicitly approved |

Phases may be parallelized only where dependencies and ownership are clear. Do not combine this work with the NPT-OPS-001 deployment-governance PR.

## 7. Required evidence and release gates

For each deliverable, record:
- exact repository commit and PR;
- owning source contract and code path;
- automated test names and exact run URLs;
- manual acceptance evidence where required;
- unresolved risks and explicit NOT RUN / BLOCKED states;
- reviewer identity and independent review outcome.

Release gates:
1. Capability output is contract-backed and fail-closed.
2. Public docs examples match implemented API contracts.
3. No secret or privileged internal detail appears in public documentation.
4. Status telemetry is read-only and freshness-aware.
5. Incident publication is authenticated, authorized, auditable, and human-approved.
6. Availability claims are reproducible from retained evidence.
7. Accessibility, security, and browser QA pass on the exact candidate SHA.
8. Production publication/deployment requires separate explicit authorization.

## 8. Explicit exclusions and safety boundaries

This roadmap does not authorize:
- merging or updating `main`;
- production deployment, promotion, alias/domain changes, or Vercel settings;
- Supabase production schema/data changes or migrations;
- production Edge Function changes or execution;
- changing provider credentials, secrets, webhooks, or live-mode settings;
- real payments, transfers, wallet provisioning, or financial execution;
- publishing incident or availability claims without validated evidence;
- changes to the Sovereign Mineral design system.

The existing NPT-OPS-001 / PR #327 work remains a separate active track. Its generated Production URL access evidence and hosted environment-isolation evidence remain blockers; this roadmap does not replace or waive those gates.

## 9. Immediate next actions

1. Continue PR #327 through exact-head CI and independent NEA-01 evidence review; do not merge while its release gate is blocked.
2. Inventory the canonical capability registry and API schemas for Docs workstream A1.
3. Inventory existing read-only health endpoints and telemetry for Status workstream B1/B2.
4. Propose separate implementation PRs for Docs and Status only after the source-of-truth and ownership inventories are reviewed.
5. Keep each PR narrow, independently testable, and independently reviewable.
