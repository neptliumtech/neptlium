# Neptlium ONE — Execution Checkpoint

**Checkpoint date:** 2026-12-02  
**Repository:** `neptliumtech/neptlium`  
**Canonical branch:** `main`  
**Baseline inspected:** `32dd266d0ed2796aae3c677640a51d4c0f7d3531`  
**Production release:** Not authorized or performed by this checkpoint

This document records implementation and infrastructure evidence. It is not a production-readiness certificate.

## 1. Implementation branches and pull requests

| PR | Scope | Latest validation observed | Integration state |
|---|---|---|---|
| [#207](https://github.com/neptliumtech/neptlium/pull/207) | Temporal Python worker and durable approval-wait workflow | Dedicated worker tests, repository CI and product-family checks passed | Draft; unmerged |
| [#208](https://github.com/neptliumtech/neptlium/pull/208) | Correct Admin audit writer to use `platform_audit_events` | Repository, platform-core and product-family checks passed | Draft; unmerged |
| [#209](https://github.com/neptliumtech/neptlium/pull/209) | Read-only Evidence & Audit workspace | Platform-core and product-family checks passed | Draft; stacked on #208 |
| [#210](https://github.com/neptliumtech/neptlium/pull/210) | Eight-domain HTTP reachability monitoring | Platform-core and product-family checks passed | Draft; stacked on #209 |
| [#211](https://github.com/neptliumtech/neptlium/pull/211) | Admin TOTP MFA, AAL2 enforcement and one-time primary-owner bootstrap | Platform-core and product-family checks passed | Draft; stacked on #210 |
| [#212](https://github.com/neptliumtech/neptlium/pull/212) | Read-only aggregation of existing governed approval queues | Product-family validation passed | Draft; stacked on #211 |
| [#213](https://github.com/neptliumtech/neptlium/pull/213) | Company Overview with product reachability snapshot | Product-family validation passed | Draft; stacked on #212 |

All listed changes remain unmerged. Passing CI does not imply independent security certification or production approval.

## 2. Implemented functionality

### Temporal foundation
- Persistent Python worker using Temporal Python SDK.
- Durable approval-wait workflow with bounded expiry.
- Action-digest binding for approval decisions.
- Stale decision, duplicate resolution and requester self-approval rejection.
- Local run instructions and dedicated GitHub Actions tests.

**Not yet demonstrated:** local Temporal server/worker end-to-end execution, API-to-Temporal integration, persistent production worker hosting, or Temporal Cloud operation.

### Admin audit
- Admin audit writes target the existing append-only `platform_audit_events` table.
- Evidence & Audit page reads persisted events through the Neptlium API.
- The page does not expose raw metadata payloads.
- Empty results are displayed as empty; no activity is fabricated.

### Product Health
- Eight fixed Neptlium domains are probed from the authenticated Admin API.
- The UI reports HTTP reachability, response status, latency and check time.
- Probes have bounded timeouts and do not follow redirects.
- Reachability is explicitly not represented as application readiness, provider health, authentication health or financial correctness.
- Checks run on page load; scheduled monitoring and alerting are not yet connected.

### Approval Centre
- Aggregates existing governed withdrawal approvals and capital allocation requests.
- Excludes withdrawal records not explicitly marked as governed from the governed approval count.
- Actual approve/reject/execute operations remain in existing API-backed queues.
- This is not yet the general company-wide Temporal approval centre.

### Admin MFA and owner bootstrap
- Supabase Auth TOTP enrollment and challenge flows are implemented.
- Admin guards and the API require AAL2 for privileged Admin access.
- A one-time owner bootstrap is restricted to the designated verified email, active authenticated principal, AAL2 session, explicit owner attestation and an empty super-admin slot.
- The bootstrap has no target-user parameter and cannot create additional super-admins after the first assignment.
- It records start and completion events in the canonical audit table and attempts rollback if completion evidence cannot be written.

**Not yet performed:** MFA enrollment by the owner, owner attestation, role provisioning, or production Admin login.

## 3. Vercel production deployment evidence

Read-only production deployment records inspected on 2026-12-02:

| Application | Latest production deployment | Last observed READY deployment | Source organization in deployment metadata |
|---|---|---|---|
| Public Web | CANCELED | `ef560ffa78b87972963999472ede9a9924aca71e` | `Neptliumforge` |
| Capital | READY — `4ff9b49c9bb735b52dcc44af194f6190d0fe2d45` | Same | `neptliumtech` |
| API | READY — `4ff9b49c9bb735b52dcc44af194f6190d0fe2d45` | Same | `neptliumtech` |
| Pay | CANCELED | `4ef8e3a9991afe59ccd33112691145009bc960f8` | `Neptliumforge` |
| Treasury | CANCELED | `4ef8e3a9991afe59ccd33112691145009bc960f8` | `Neptliumforge` |
| Admin | CANCELED | `59291e398466f588690685b76e1162659eae914a` | `Neptliumforge` |
| Docs | CANCELED | `4ef8e3a9991afe59ccd33112691145009bc960f8` | `Neptliumforge` |
| Status | CANCELED | `4ef8e3a9991afe59ccd33112691145009bc960f8` | `Neptliumforge` |

The six older deployment records show the former GitHub organization as their source. Current Vercel Git integration settings must be independently reconciled before changing them. Deployment history alone does not prove the current project-link configuration.

### Admin production environment

The inspected Admin Production environment inventory contains `NEPTLIUM_API_URL` and `NEXT_PUBLIC_SITE_URL`, but no `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The project also reports no current live production deployment.

**Blocker:** Admin cannot be treated as production-ready until its canonical repository link, production Supabase configuration, deployment and authentication are reconciled and tested.

No Vercel project link, environment variable, DNS record or production deployment was changed by this work.

## 4. Verified database and identity observations

- Production and Development Supabase projects were inspected read-only.
- `platform_audit_events` exists in both projects, with RLS enabled and append-only behavior.
- `api_audit_events`, which the pre-existing Admin API audit writer referenced, was absent from both inspected schemas. PR #208 corrects that mismatch.
- The production `user_roles` table currently has no role assignments.
- The database has a unique partial index enforcing one `super_admin` assignment.
- The designated owner account exists in Production Auth, has a confirmed email and an active identity principal; no verified MFA factor was present at inspection time.

No role was granted, no database migration was applied and no production data was modified.

## 5. Outstanding implementation work

| Area | Remaining work | Current blocker or dependency |
|---|---|---|
| Work Management | Durable company tasks, owners, dependencies, completion evidence and workflow links | Requires reviewed task/approval schema and migration artifact |
| General Approval Centre | Persisted approvals, exact action/version binding, approve/reject/request-changes and Temporal signaling | Requires durable approval storage and API-to-worker integration |
| Cost Centre | Model, worker, Temporal, Vercel, Supabase and provider spend ingestion; budgets and alerts | No verified in-app billing/usage connector configuration yet |
| Company Operations | Scheduled briefings, deadlines, meeting prep, commitments and escalations | Requires durable work records and a persistent scheduler/worker |
| Engineering Operations | GitHub/CEI/NEI/REA/NEA orchestration from Admin | Requires scoped service integration and policy mapping |
| Product Operations | Deeper app readiness, provider exceptions, payment lifecycle and incident telemetry | HTTP probes are only the first reachability signal |
| Notifications | Critical, approval, daily briefing and recovery notifications | Resend delivery workflow not yet connected to Neptlium ONE |
| Authentication | Owner MFA enrollment, owner bootstrap, cross-surface session behavior | Admin production environment is not yet usable |
| Deployment | Canonical Vercel project links and controlled Preview validation | Six production deployment histories still reference the former GitHub organization |
| Security | Independent review of the new authority and provisioning paths | NEA independent certification and production release approval remain outstanding |

## 6. Safety and release disposition

- No PR was merged.
- No production deployment was initiated.
- No production environment variable or project link was changed.
- No production database migration or financial action was performed.
- No Temporal Cloud subscription or other new paid infrastructure was activated.
- No primary-owner role was granted.
- No secrets or credential values are recorded in this document.

**Disposition:** implementation is in progress. The current PRs establish useful foundations and several read-only Admin workspaces, but NEPTLIUM ONE is not complete and is not production-ready. Production release remains withheld pending infrastructure reconciliation, owner MFA/provisioning, full workflow and data integration, independent security review and explicit release approval.
