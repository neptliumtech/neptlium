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


## 14. Review-driven normative clarifications (B3-D1 revision)

This section supersedes any less-specific or conflicting lifecycle, authorization, publication, cache, replay, or time-handling language above. These are design requirements, not implemented behavior.

### 14.1 Separate B3 authorization path

The current single-`super_admin` Admin gate cannot provide two independent eligible operators. B3 must not add incident capabilities behind that gate and claim dual control is thereby achieved.

Before implementation, define a separately scoped platform-operations authorization path for both API and console. It must:
- retain verified Supabase identity, stable-principal resolution, and AAL2 session assurance;
- evaluate B3 capabilities server-side, scoped to the B3 resource/action, with explicit grant, expiry, revocation, delegation and deny-by-default behavior;
- avoid granting or requiring a second general `super_admin` role;
- leave existing Admin routes and protections unchanged;
- demonstrate, in isolated tests, that two distinct eligible principals can author/review/publish without either receiving general administrator authority.

AAL2 is not recent reauthentication. If a high-impact action requires freshness, define and enforce a separate maximum authentication age and step-up rule. No emergency bypass is enabled by this proposal.

### 14.2 Approval eligibility and contribution tracking

Independent review is required for every public revision by default. Risk classes may add controls, but must not weaken this baseline without a separately approved policy.

Each immutable candidate revision records all contributing principals (author, editors, submitter and any person who materially changed the public snapshot). None may approve that revision. Approval must re-check, at the publication transaction:
- reviewer identity and current capability;
- reviewer independence from all contributors;
- current policy and risk classification;
- approval expiry and exact candidate version/digest;
- expected active public revision.

Revoked, expired, superseded or policy-invalid approvals cannot publish. A rejected revision remains private; resubmission creates a new candidate revision and requires a new review.

### 14.3 Immutable revisions and active public pointer

Model content revisions as immutable candidates and publication as a separate active pointer per record.

- Draft/edit creates a candidate revision; it never mutates an existing revision.
- Review records explicit approve/reject decisions against the exact normalized public snapshot digest.
- Publication atomically compare-and-swaps the expected active revision to the approved candidate and commits audit/idempotency state.
- Withdrawal atomically compare-and-swaps the expected active revision to none and commits its audit/idempotency state.
- Rejection of a candidate never removes a previously active revision. The old active revision remains public until explicitly replaced or withdrawn.
- A replacement candidate remains private while pending review. If a previously published item is materially changed, the currently active revision remains visible until replacement succeeds or a separately authorized withdrawal occurs.
- A delayed publish cannot restore content after a newer withdrawal; stale expected-active-revision values conflict.
- Approval and publication are distinct decisions, with publication an explicit second command. Both decisions are audited.

### 14.4 Public visibility, cache and result semantics

Version one must send `Cache-Control: no-store` on the public incident/maintenance API and Status responses. Do not serve stale content as fallback.

Withdrawal's visibility guarantee is bounded by the request/response transaction: after a successful withdrawal response, subsequent origin reads must not return the withdrawn revision. The implementation must prevent stale replicas, in-flight refreshes and process-local caches from repopulating it; if this guarantee cannot be met, withdrawal must fail rather than report success. Browser/CDN caching must be disabled for these responses.

Return explicit envelope outcomes:
- `ok`: complete, verified current projection (including a genuinely empty list);
- `partial`: some records were omitted due to invalid data, with a non-sensitive degraded indicator and correlation ID; never imply the list is complete;
- `unavailable`: projection cannot be verified; no notice payload is served.

A malformed record must not silently turn the response into a verified empty list. No unverifiable stale notice is served during origin failure. Log detailed diagnostics only in the protected internal channel.

### 14.5 Idempotency claim and replay ordering

For each command, atomically claim a unique tuple of stable principal, authorization scope, command type and idempotency-key digest. Compute a server-side canonical request digest over command type, target ID, expected record version, expected active revision and normalized command payload. Do not trust a client-supplied digest.

Processing order:
1. Authenticate and resolve the stable principal; enforce current AAL2 and current authorization before disclosing any stored result.
2. Atomically claim or load the scoped idempotency tuple.
3. If the tuple exists with a matching server-computed digest and committed result, return that original result before evaluating current-version staleness.
4. If the tuple exists with a different digest, return conflict.
5. For a new claim, validate expected record and active-public-revision versions, execute one transition, persist one result and one canonical success event in the same transaction.
6. Serialize simultaneous claims using a unique constraint/transactional lock; only one transition may win.

Define a documented retention window covering the maximum supported retry period. After expiry, old keys must not be silently treated as safe retries; use a tombstone or explicit expired-key conflict policy. Failed/denied attempts are separate security-attempt records and must not be represented as committed lifecycle events.

### 14.6 Denied attempts, audit attribution and review events

Separate security-attempt telemetry from committed domain transitions. A denied or rolled-back command has no resulting record version and must not fabricate one. Record the authenticated principal when available, request/correlation ID, action, denial/failure reason code and timestamp in a protected security log. If identity resolution fails, actor is explicitly absent/unknown.

Committed audit events record both:
- the stable Neptlium principal ID used for authorization; and
- the authenticated provider/Auth subject identifier, with an explicit mapping/version reference.

Do not assume these identifiers are interchangeable. The existing `platform_audit_events.actor_user_id` references `auth.users`; a future B3 schema must preserve both identities without changing the meaning of that existing field.

Add explicit committed event types for publication approval, rejection, publication, replacement and withdrawal, plus maintenance approval/rejection/withdrawal. Record reviewer, decision, reason, candidate revision, normalized snapshot digest and approval expiry. Audit outage denies the command; it does not create a successful transition.

### 14.7 Explicit transition rules

All unlisted transitions are denied. The implementation contract must encode these edges and test actor, capability, evidence, reason, audit and publication effects.

| Aggregate | From | To | Rule |
| --- | --- | --- | --- |
| Incident | draft | investigating | incident.create or incident.update; accountable owner and initial evidence/reason |
| Incident | investigating | identified | incident.update; impact/services assessed; root cause may remain unknown |
| Incident | identified | monitoring | incident.update; mitigation and monitoring evidence |
| Incident | monitoring | identified | incident.update; new impact/evidence invalidates prior monitoring assertion |
| Incident | identified | investigating | incident.update; scope/cause assessment reopened with reason |
| Incident | monitoring | resolved | incident.resolve; resolution evidence and impact-ended timestamp |
| Incident | resolved | investigating | incident.reopen; new lifecycle event and reason; never rewrite prior events |
| Incident | resolved | closed | incident.close; follow-up owner and closure evidence |
| Incident | closed | investigating | incident.reopen; elevated capability, reason and new lifecycle event |
| Incident | any non-closed active state | false_alarm | incident.disposition_false_alarm; evidence/reason; never claim mitigation or restoration |
| Maintenance | draft | scheduled | maintenance.schedule; validated window, owner and reviewed impact |
| Maintenance | scheduled | in_progress | maintenance.start; actual start timestamp and evidence |
| Maintenance | in_progress | completed | maintenance.complete; actual end and completion evidence |
| Maintenance | scheduled | cancelled | maintenance.cancel; reason; existing public notice remains until an explicit reviewed cancellation revision is published or withdrawn |
| Maintenance | in_progress | cancelled | maintenance.cancel; reason and actual end if work stopped; same public visibility rule |
| Maintenance | scheduled | scheduled | maintenance.reschedule; preserve old window; fresh review required for changed public content |
| Maintenance | in_progress | in_progress | maintenance.extend; explicit reason and actual progress; preserve prior planned window and actuals |

Incident closure is private administrative disposition; public incident state remains `resolved` until an explicit reviewed withdrawal. False-alarm disposition is internal and does not imply mitigation. Reopening creates a new event/version and returns the operational state to investigating; any public update is a new candidate revision.

### 14.8 Maintenance time and publication rules

Parse local input using the supplied IANA timezone and explicit UTC offset. Reject:
- nonexistent spring-forward local times;
- ambiguous fall-back local times unless the operator explicitly selects the intended offset/fold;
- offsets inconsistent with the IANA zone at that instant;
- invalid zones and end instants not strictly after start.

Persist UTC instants plus original IANA zone and selected offset/fold evidence. Rescheduling is allowed only while scheduled. An in-progress window may be extended only through the separate extension transition; preserve original planned window and all actual timestamps.

A changed or cancelled published maintenance notice requires a fresh candidate revision and independent review. The prior active notice remains visible until the new revision is explicitly published or the old one is explicitly withdrawn. Operational cancellation must never depend on public publisher availability; it commits privately and creates a publication task/state separately.

### 14.9 Public snapshot privacy and approval binding

Public title, summary and identifiers are separate from internal fields. Both incident and maintenance use opaque public-safe IDs unrelated to internal primary keys. Version one permits no URLs.

Normalize text once before review, enforce length and Unicode/control-character policy, and store the canonical normalized snapshot. Do not perform a second transformation that changes meaning at projection time. Projection validates the stored snapshot and exact digest; any drift fails closed and is observable.

Approval digest covers the complete public snapshot, including title, summary, severity/state, affected services and all public timestamps/windows. `updated_at` is the public revision's publication/update timestamp, not a private editing timestamp. Require explicit privacy review for content and affected-service selection; plain text alone does not prevent disclosure of customer names, account identifiers, hostnames or other private details.

### 14.10 Source qualification for B1/B2

The B1/B2 Public API status row in draft PR #330 represents successful completion of the public status route, not internal readiness. It must be labelled as public-route reachability and must not be described as a comprehensive internal API readiness signal. The service IDs in the B3 proposed projection match the B1/B2 draft allowlist at the reviewed revision.

### 14.11 Implementation gates

B3-D1 is not complete until the transition table, authorization path, approval rules, active-revision semantics, idempotency ordering, privacy snapshot and public result semantics above receive independent review and explicit governance approval.

B3-I1 may proceed only after a separate implementation authorization. B3-I2 requires explicit migration authorization and isolated disposable-database tests. No part of this addendum authorizes production access, migration, runtime changes, configuration, deployment, public publication, customer notification, merge, or changes to PR #327 or #330.


## 15. Second-review clarifications (normative; supersedes conflicting earlier text)

### 15.1 Freeze the reviewed snapshot before approval

The normalized public snapshot is finalized before submission for review. Its `updated_at` value is the candidate revision's server-assigned finalization timestamp and is immutable thereafter. It is not populated or changed at publication time.

If publication time is useful, return a separate server-generated `published_at` envelope/metadata field. It is not part of the approved content digest and cannot alter the candidate snapshot. Delayed publication therefore does not change the reviewed digest. Any content or snapshot timestamp change requires a new candidate and review.

### 15.2 Separate operational, candidate and publication-generation versions

Do not overload one record version for operational edits, candidate review, and public visibility. Track these independently:

- `operational_version`: monotonic version of the private operational aggregate.
- `candidate_revision_id`: immutable unique ID for a finalized public candidate; it records the source `operational_version` and normalized snapshot digest.
- `publication_generation`: monotonic per-aggregate counter advanced on every successful publish, replacement or withdrawal, including transitions where the active pointer becomes empty.
- `active_candidate_revision_id`: nullable pointer to the currently visible candidate.

Approval binds to candidate ID, source operational version, digest, reviewer identity, policy version, expiry, and the expected publication generation observed at approval. Approval itself does not mutate the source operational version or candidate. Publication must compare the current operational version, candidate ID/digest, approval validity, and publication generation with the approved values, then atomically advance the generation and set the active pointer. Withdrawal similarly compares the expected generation and advances it while clearing the pointer.

The generation is never derived from the nullable pointer. Thus `none → A → none` advances the generation twice and an older pending publish cannot pass by observing `none` again. Re-approval is required after any operational-version or publication-generation change. Idempotency digests include candidate ID, source operational version and expected publication generation.

Required tests: approval followed by publication with no edits succeeds; a stale approval after an operational edit fails; delayed publication after an intervening publish/withdraw cycle conflicts even though the pointer is empty.

### 15.3 Complete capability and command coverage

The B3 authorization design must define at least these distinct capabilities and enforce them server-side:

| Capability | Scope |
| --- | --- |
| `incident.read_internal` | Read private incident aggregate and evidence metadata |
| `incident.create` | Create an incident in draft |
| `incident.update` | Edit permitted operational fields and submit an incident candidate |
| `incident.resolve` / `incident.close` / `incident.reopen` | Corresponding explicit lifecycle commands |
| `incident.disposition_false_alarm` | Record a false-alarm disposition |
| `incident.publish_review` | Approve or reject an incident candidate; reviewer must be independent |
| `incident.publish` | Explicitly publish an approved incident candidate |
| `incident.withdraw` | Withdraw the active incident candidate; independent review required |
| `maintenance.read_internal` | Read private maintenance aggregate and evidence metadata |
| `maintenance.create` | Create maintenance in draft |
| `maintenance.schedule` | Transition draft to scheduled |
| `maintenance.update` | Edit allowed non-transition fields only; cannot cancel, reschedule, extend, approve, publish or withdraw |
| `maintenance.reschedule` / `maintenance.extend` / `maintenance.start` / `maintenance.complete` / `maintenance.cancel` | Corresponding explicit lifecycle commands |
| `maintenance.publish_review` | Approve or reject a maintenance candidate; reviewer must be independent |
| `maintenance.publish` | Explicitly publish an approved maintenance candidate |
| `maintenance.withdraw` | Withdraw active maintenance candidate; independent review required |

Creating an aggregate is an explicit command that creates version 1 in `draft`; it is not an implicit side effect of scheduling. Candidate submission is an explicit command requiring the corresponding update capability and a finalized public snapshot. Approval and rejection are explicit commands requiring the relevant `*.publish_review` capability and an eligible source state of `pending_review`. Approval does not itself publish. Publication requires the corresponding `*.publish` capability and a currently valid approval. Withdrawal requires `*.withdraw` and an independent reviewer approval of the withdrawal intent; the actual withdrawal is a separate explicit command. No emergency bypass is defined.

### 15.4 Complete false-alarm and closure visibility semantics

The `false_alarm` disposition is permitted only from `investigating`, `identified` or `monitoring`. It is an internal terminal disposition with evidence and reason; it is not a claim of mitigation, recovery or service restoration. It cannot be applied from `draft`, `resolved` or `closed`. A false-alarm record may be reopened only through an explicit elevated `incident.reopen` command with new evidence and a new lifecycle event.

Closing an incident is private administrative disposition. It does not change the active public pointer, public state, or publication generation. If the active pointer is `none`, it remains `none`; if it points to a public `monitoring` revision, that revision remains visible and unchanged. To show `resolved`, an operator must submit and independently review a new candidate whose public state is `resolved`, then explicitly publish it. Withdrawal of either incident or maintenance publication requires independent review of the withdrawal intent and a separately authorized withdrawal command. Operational closure/cancellation must not wait for that review or publisher availability.

### 15.5 Complete bounded-list semantics

Define the eligible relevance window before applying response limits: include active incidents and maintenance whose state is not terminal, plus terminal items whose public `updated_at` falls within the documented recent-history window. Define a deterministic total ordering (for example, severity rank then `updated_at` descending then opaque public ID ascending for incidents; planned start then `updated_at` descending then opaque ID ascending for maintenance). The precise history window and limits must be versioned configuration, not implicit query defaults.

The server must detect both count-limit and serialized-byte-limit truncation. If any otherwise eligible item is omitted due to either limit, return `partial` with a non-sensitive `truncated: true` indicator and stable continuation cursor or an explicit statement that no cursor is available. `ok` is permitted only when every eligible item in the evaluated snapshot is included. Invalid-record omission also returns `partial`; if both invalid records and truncation occur, report both non-sensitive indicators. Snapshot-consistent pagination, if implemented, must bind the cursor to a stable snapshot/revision and reject expired cursors rather than silently skipping records.

Required tests cover 0, exactly-at-limit, limit-plus-one, byte-limit truncation, invalid records, and concurrent updates during pagination.


## 16. Third-review corrections — withdrawal authorization and v1 pagination

This section is normative and supersedes any conflicting withdrawal or pagination language above.

### 16.1 Withdrawal is a separately reviewed command workflow

Withdrawal is not authorized by the original content-approval decision. It is a new governed action with its own intent, reviewer decision and execution preconditions. For each aggregate type, define these distinct capabilities:

- `incident.withdraw_request` / `maintenance.withdraw_request`: create a private withdrawal intent; the requester must provide a bounded reason.
- `incident.withdraw_review` / `maintenance.withdraw_review`: approve or reject the exact withdrawal intent; the reviewer must be a different stable principal from the requester and from every contributor to the active candidate. The reviewer must hold current review capability at decision time.
- `incident.withdraw` / `maintenance.withdraw`: execute an approved withdrawal; this is not a review capability and cannot approve its own intent.

A withdrawal intent is immutable and binds to the aggregate ID, active candidate revision ID, current publication generation, reason digest, requester principal, policy version and expiry. Approval binds to that exact intent digest and records reviewer principal, decision, timestamp and expiry. Rejection leaves the active public pointer unchanged. Editing the reason or changing the target requires a new intent and review.

At approval time, reject the request if database time is at or beyond the withdrawal intent expiry; an expired intent cannot be approved even if its digest is otherwise valid. At execution, within the same database transaction that would clear the pointer, require database time to be strictly before both the immutable withdrawal intent expiry and the approval expiry. Re-check requester/reviewer eligibility, current review and execution capabilities, policy, the active candidate ID and publication generation. If either expiry has passed, deny execution, preserve the active pointer and generation, and record only the denied security attempt (not a committed withdrawal domain event). Clear the pointer and advance the generation atomically with the committed audit and idempotency result only when every precondition passes. If the active candidate or generation changed while approval was pending—including replacement of A by B—return conflict and leave the current pointer untouched; a new withdrawal intent must target the currently active candidate. A successful withdrawal must never clear a replacement candidate that was not included in the approved intent.

Required tests: requester cannot review own withdrawal; contributor cannot review withdrawal; revoked reviewer cannot authorize approval or execution; approval of an already-expired intent is denied; intent expires while approval remains current and execution is denied with pointer/generation preserved and only a denied security attempt recorded; approval expires while intent remains current and execution is denied; reason or target mutation invalidates approval; replacement of A by B while withdrawal of A is pending conflicts and preserves B; successful withdrawal advances generation exactly once.

### 16.2 Public pagination is disabled in version one

Version one returns a single bounded response and does not issue continuation cursors or page tokens. When count or serialized-byte limits omit eligible records, return `partial` with `truncated: true` and an explicit `pagination: "not_available"` indicator. Never imply that a truncated response is complete.

This deliberately avoids serving a historical cursor snapshot after a notice has been withdrawn. Any future pagination feature requires a separate design and review. At minimum, it must revalidate current visibility before every page response, invalidate or reject snapshots affected by withdrawal, and force a restart on generation conflict. A cursor created before withdrawal must never expose the withdrawn revision on a later page.

Required tests: request page two after withdrawal is impossible in v1 because no cursor is emitted; clients receive an explicit no-pagination indicator with truncation; any future pagination implementation must test withdrawal between pages before it can be enabled.
