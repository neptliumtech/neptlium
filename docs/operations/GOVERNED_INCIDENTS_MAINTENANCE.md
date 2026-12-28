# B3 — Governed Incident and Maintenance Management

**Status: DESIGN PROPOSAL — NOT IMPLEMENTED.**  
**Scope:** architecture and contracts only. This document does not authorize schema changes, runtime implementation, production access, configuration changes, publication, customer notification, or deployment.

## 1. Purpose and boundaries

B3 adds a governed communications and operational-record layer to the Public Status B1/B2 foundation. It allows authorized operators to record incidents and maintenance, review public-safe content, and publish approved notices.

It does **not** create a new health monitor, infer incidents from probes, change financial truth, or make public communications an authority for operational or financial state.

### Existing verified foundations

- Public Status B1/B2 is proposed in draft [PR #330](https://github.com/neptliumtech/neptlium/pull/330). It projects an allowlisted subset of existing product-health observations. Unsupported signals remain Unknown.
- The Admin API verifies the Supabase Auth token, resolves the stable Neptlium principal, requires AAL2, then checks the Neptlium-owned role. Current Admin routes require `super_admin`; this is not a fine-grained incident capability system.
- `AdminRepository.audit(...)` and `platform_audit_events` are existing audit primitives. The current route pattern may write audit separately from the business mutation; B3 must not assume those operations are transactionally atomic.
- `docs/operations/OPERATIONS.md` already describes incident triage and recovery as operator practice. It also states that the public Status application has no connected status publisher.
- Existing notification records are customer-scoped notifications, not an incident-publication or mass-notification authority.

These are reuse points and constraints, not proof that a governed incident publisher already exists.

## 2. Domain separation

Keep three independent facts separate:

1. **Observed service condition** — supplied by the existing product-health reader and its timestamps/freshness.
2. **Incident or maintenance record** — an operator-managed operational record with evidence, lifecycle and ownership.
3. **Publication state** — whether a reviewed, sanitized representation is visible publicly.

A probe becoming degraded does not create an incident. An incident being published does not prove a service is degraded. A maintenance notice does not alter service health. Closing an incident does not itself restore a service or reconcile a financial operation.

Public Status should compose these domains as separate sections and preserve their distinct timestamps and provenance.

## 3. Incident lifecycle

### 3.1 Operational lifecycle

Proposed state machine:

```text
draft -> investigating -> identified -> monitoring -> resolved -> closed
             ^                 |             |
             |                 +-------------+
             +---- reopen / new evidence -----+
```

- `draft`: private record; incomplete records are not publishable.
- `investigating`: active investigation; cause or scope may be unknown.
- `identified`: impact and affected services have been assessed sufficiently for a meaningful update. Root cause may remain unknown.
- `monitoring`: mitigation is in place; recovery is being observed but not yet accepted.
- `resolved`: operator records resolution evidence and the time the impact ended. This does not assert all dependent systems are healthy.
- `closed`: administrative closure after required review, evidence and follow-up ownership are complete.

Reopening a resolved/closed incident creates an explicit new lifecycle event and version; it must not rewrite historical updates. The state machine is a proposal and must be challenged during independent review before implementation.

### 3.2 Required incident attributes

- immutable incident ID and monotonically increasing version;
- human-readable title and public summary, stored separately from internal notes;
- severity from a controlled enum (proposed: `minor`, `major`, `critical`); do not infer severity from a probe;
- affected service IDs restricted to the Public Status service allowlist;
- operational state and separate publication state;
- occurrence/start time, last-updated time, optional resolved time;
- accountable owner principal and current incident commander/on-call assignment;
- internal impact assessment, mitigation, root-cause status and follow-up references;
- evidence references and digests, not copied raw secrets or provider payloads;
- created/updated actor, request ID and audit correlation.

Unknown cause, scope or end time must remain explicitly unknown/null rather than being fabricated.

## 4. Maintenance lifecycle

Proposed operational states:

```text
scheduled -> in_progress -> completed
     |             |
     +-> cancelled +-> cancelled (with explicit reason)
```

Rescheduling creates a new version and retains the prior planned window in history. Cancellation is an explicit event, not deletion.

Required attributes:

- immutable maintenance ID and version;
- title and separately reviewed public summary;
- affected service IDs from the approved allowlist;
- planned start/end as timezone-aware instants, plus the operator-entered IANA timezone for display;
- actual start/end when observed, never inferred from the schedule;
- customer impact and expected degradation as controlled, reviewed values;
- operational state and separate publication state;
- owner, reason, update cadence, evidence references and audit correlation.

Reject end times at or before start times, invalid timezone identifiers, and ambiguous local-time conversions. Store canonical instants in UTC; preserve the IANA timezone for presentation. A scheduled window is not proof that work started.

## 5. Publication lifecycle and content controls

Publication is separate from the operational lifecycle:

```text
draft -> pending_review -> published -> withdrawn
                   |           |
                   +-> rejected +-> republish as a new reviewed version
```

- Authors can prepare a private draft.
- A reviewer with publication authority reviews the exact immutable version and its public projection.
- Publication is an explicit command; saving or resolving an operational record does not publish it.
- Editing a published record creates a new version and returns it to review. Never silently mutate text already approved.
- Withdrawal hides the public projection but preserves the record and audit history.
- Republish requires review of the new version.
- Public rendering uses plain text and a fixed schema; do not accept arbitrary HTML, Markdown, URLs, embeds or executable content.

For major/critical incidents, material service-impact claims, security/privacy incidents, or broad maintenance, require dual control: the author cannot approve their own publication. The exact severity threshold and emergency exception policy require human governance approval. An emergency path, if ever approved, must be narrowly scoped, time-bounded, automatically flagged for post-publication review, and fully audited.

## 6. Authorization model

AAL2 is a required session-assurance condition for privileged Admin operations, not a capability. Authentication, principal mapping, role, capability, resource scope and approval are separate checks.

Proposed capabilities (not current roles):

| Capability | Permitted action | Restrictions |
| --- | --- | --- |
| `incident.read_internal` | Read private incident records | Least-privilege operational scope |
| `incident.create` | Create private incident draft | Cannot publish |
| `incident.update` | Update investigation and mitigation | Version precondition; reason required for material changes |
| `incident.resolve` | Resolve with evidence | Cannot claim service restoration |
| `incident.close` | Close reviewed record | Required follow-up/evidence checks |
| `incident.publish` | Publish reviewed public version | Separate from author; dual control for high-impact cases |
| `incident.withdraw` | Withdraw public projection | Reason and audit required |
| `maintenance.create` | Create maintenance draft | Cannot publish |
| `maintenance.update` | Change schedule/status | Reschedule/cancel reason; preserve history |
| `maintenance.publish` | Publish reviewed window | Separate reviewer; validate time window |
| `maintenance.cancel` | Cancel planned/in-progress window | Reason and public update when previously published |
| `status.read_public` | Read published projection | No private record access |

**Current gap:** the inspected Admin route gate is AAL2 plus a single `super_admin` role. No incident-specific capabilities or dual-control workflow was verified. Do not silently map these proposed capabilities to existing role names. A separate reviewed authorization design must define capability storage, delegation, resource scope, revocation and evaluation before implementation.

Authorization must be evaluated server-side on every command. UI visibility is not authorization. Self-approval checks compare stable principal IDs, not email addresses. If identity, role, capability, approval, or policy data is unavailable or ambiguous, the command fails closed.

## 7. Audit and evidence contract

Every privileged command must produce an immutable audit event containing:

- event ID and event type;
- stable actor principal ID and the effective capability/authorization decision;
- request/correlation ID and idempotency key digest (never the raw key);
- target record ID and resulting version;
- action timestamp and outcome;
- reason code and safe, bounded metadata;
- before/after digest or safe projection reference;
- approval reference and approver principal when dual control applies;
- evidence references/digests and source classification.

Proposed event vocabulary:

- `status.incident.created`
- `status.incident.updated`
- `status.incident.resolved`
- `status.incident.closed`
- `status.incident.publication.requested`
- `status.incident.published`
- `status.incident.withdrawn`
- `status.maintenance.created`
- `status.maintenance.updated`
- `status.maintenance.started`
- `status.maintenance.completed`
- `status.maintenance.cancelled`
- `status.maintenance.published`
- `status.maintenance.withdrawn`

**Atomicity requirement:** privileged state transition, version change, idempotency result and canonical audit event must commit atomically. The current pattern of a repository mutation followed by a separate audit call is insufficient for this guarantee. Prefer a narrowly scoped database transaction/RPC or equivalent transactional repository boundary, with append-only event history and explicit grants. If audit persistence fails, the privileged transition must not commit.

Do not store secrets, access tokens, raw provider payloads, private incident notes or unnecessary personal data in audit metadata. Retain evidence by immutable reference and digest under its owning domain's access controls.

## 8. Public projection contract

The public API must serve only published versions through a dedicated projection, never by forwarding an internal row or audit event.

Proposed shape:

```ts
type PublicIncident = {
  id: string;                 // opaque public-safe ID
  title: string;              // reviewed plain text
  summary: string;            // reviewed plain text
  severity: 'minor' | 'major' | 'critical';
  state: 'investigating' | 'identified' | 'monitoring' | 'resolved';
  affected_services: Array<
    'website' | 'capital' | 'treasury' | 'api' | 'pay' |
    'provider_ingress' | 'notifications' | 'documents'
  >;
  started_at: string | null;
  updated_at: string;
  resolved_at: string | null;
};

type PublicMaintenance = {
  id: string;
  title: string;
  summary: string;
  state: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  affected_services: PublicIncident['affected_services'];
  planned_start_at: string;
  planned_end_at: string;
  actual_start_at: string | null;
  actual_end_at: string | null;
  updated_at: string;
};
```

The response envelope should include a generated timestamp and a bounded list of currently relevant published items. Do not expose internal IDs unless explicitly reviewed as public-safe, actor/owner identities, internal notes, root-cause evidence, customer/account identifiers, IP addresses, deployment topology, hostnames, provider state/configuration, raw audit metadata, private attachments, or unreviewed free text.

Validate and normalize content at write time and again at projection time. Apply strict length limits, Unicode/control-character policy, safe URL policy (prefer no URLs in v1), and output encoding. A malformed published record must be omitted or fail the projection closed with an observable internal error; it must never fall back to raw records.

## 9. Concurrency, idempotency and retention

- Every command carries an idempotency key and request digest. Reuse with a different digest returns a conflict.
- Every update carries the expected record version. A stale version returns a conflict and cannot overwrite a newer update.
- Publication approval binds to the exact record version and public-content digest. Any content change invalidates approval.
- Append immutable lifecycle events; current state is a projection of the event history or a transactionally maintained record plus append-only events.
- Use database timestamps as authoritative persistence time. Preserve client-observed time only as explicitly labelled evidence.
- Retention, legal hold, deletion/redaction and privacy obligations require a separate policy review; public withdrawal does not delete internal records.
- Rate-limit publication and update commands independently from public reads. Bound list size and response size.

## 10. Failure modes and required behavior

| Failure | Required behavior |
| --- | --- |
| Supabase Auth or principal mapping unavailable | Deny privileged command |
| AAL2 absent or malformed | Deny privileged command |
| Role/capability ambiguous or unavailable | Deny privileged command |
| Dual-control reviewer is author | Reject approval |
| Record version stale | Reject with conflict; preserve current version |
| Idempotency key reused with different request | Reject with conflict |
| Audit write/transaction unavailable | Roll back state transition |
| Public projection malformed | Omit/fail closed; never expose source row |
| Publication service unavailable | Preserve private record; do not claim published |
| Cache stale or unavailable | Label publication data unavailable/stale; do not invent current state |
| Clock/timezone invalid | Reject schedule; require corrected explicit time |
| Incident resolved while health probe remains degraded | Show both facts independently; do not auto-close or rewrite health |

## 11. Proposed implementation sequence (requires later authorization)

1. **B3-D1 — contract and threat-model review:** finalize lifecycle, publication states, capability matrix, data classification, failure semantics and public schema.
2. **B3-D2 — read-only architecture verification:** inventory the exact audit table/migrations, append-only constraints, repository transactions, role model, notification primitives, public Status data flow and existing Admin patterns. Record file/migration evidence.
3. **B3-I1 — isolated domain contracts:** pure types, state-transition validators, sanitizers and deterministic tests only; no persistence or route.
4. **B3-I2 — durable transactional persistence:** migration/RPC, append-only history, atomic audit/idempotency and grants. Requires explicit migration authorization and isolated disposable-database evidence.
5. **B3-I3 — privileged API commands:** capability evaluation, AAL2, dual control, concurrency and abuse controls. Requires separate runtime implementation authorization.
6. **B3-I4 — public read projection:** published-only endpoint, bounded cache, fail-closed projection tests.
7. **B3-I5 — Status UI and operator console:** accessible incident/maintenance views and controlled author/reviewer journeys.
8. **B3-I6 — independent acceptance and release:** exact-SHA review, isolated browser/security QA, deployment/environment review, and separate human release authorization.

## 12. Security and acceptance checklist

- [ ] No incident or maintenance is created from a probe automatically.
- [ ] No public publication is possible from an ordinary authenticated session or AAL2 alone.
- [ ] Author cannot approve their own high-impact publication.
- [ ] Every transition has explicit actor, capability, precondition, reason, audit and visibility rules.
- [ ] Audit failure rolls back privileged state mutation.
- [ ] Stale versions and duplicate/replayed commands cannot overwrite or duplicate state.
- [ ] Approval binds to the exact public-content digest.
- [ ] Public response is a strict allowlist with negative leakage tests.
- [ ] Malicious HTML, script, control characters, oversized content and unsafe links are rejected or safely encoded.
- [ ] Incident publication never asserts service health or financial settlement.
- [ ] Maintenance schedule and actual execution times remain distinct.
- [ ] Withdrawal hides public content without destroying audit history.
- [ ] Independent reviewer verifies source, tests, migration grants and public projection before any implementation is accepted.

## 13. Explicit non-authorization

This design does not authorize:
- database migrations or schema changes;
- Dev or production database mutation/query;
- API/Admin/Status runtime implementation;
- Vercel or other environment changes;
- production deployment or public publication;
- provider calls, customer notifications or financial operations;
- merging PR #330 or changing PR #327.

Any of those requires a separate explicit authorization after review of the relevant scoped proposal.
