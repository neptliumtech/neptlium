# Admin Operations

`apps/admin` is Neptlium's internal operational and control environment at `admin.neptlium.com`. It is not customer navigation and it is not itself a financial execution engine.

## Access

Supabase Auth is the active operator authentication and session authority. Admin server code sends the current Supabase access token to `api.neptlium.com`; the API resolves the `SUPABASE_AUTH` subject to a stable Neptlium principal and applies Neptlium-owned role and policy authorization.

An authenticated session alone does not grant admin or financial authority. Routes and commands require the appropriate Neptlium role, ownership/policy state, compliance state, and operation-specific authorization.

Supabase service-role credentials remain server-side infrastructure authority and never become operator credentials.

### Multi-factor authentication

**CURRENT (source):** every `/v1/admin/*` route requires a Supabase Auth session at Authenticator Assurance Level 2 (verified TOTP). `apps/api` reads the access token `aal` claim only after Supabase Auth `/auth/v1/user` has verified that same token and only when the token `sub` matches the verified subject; a missing, malformed or non-`aal2` claim fails closed with `403 admin_mfa_required` and an `admin.mfa.required` audit attempt, before the `super_admin` role check (`apps/api/src/authentication.ts`, `apps/api/src/admin-routes.ts`). `apps/admin` routes operators without a verified factor to `/mfa/enroll` and AAL1 sessions with a factor to `/mfa/challenge`; those redirects are guidance only and the API remains the enforcement point. MFA proves a stronger session, never administrative authority.

### Super administrator provisioning

**TRANSITION:** there is no in-product owner bootstrap, email-based grant or first-come `super_admin` assignment. A `super_admin` is provisioned out of band for one exact principal UUID. The database allows at most one `super_admin` (`user_roles_single_super_admin_idx`).

Prerequisites. Each one is verified by the statement below, not by assertion:

1. **Canonical audit is working.** PR #208 is merged and deployed to the API that serves Admin, so Admin writes reach `platform_audit_events`.
2. **MFA is enforced.** PR #218 is merged and deployed.
3. **Account ownership.** The account holder signs in to Admin, enrolls TOTP and completes the challenge. With no role, the API then records `admin.authorization.denied` for that principal. Because #218 checks AAL2 before role, that row proves a live AAL2 session for the exact principal. The row must be less than 24 hours old.
4. **Authorization.** The executive supplies the exact principal UUID (the Supabase Auth user ID shown in the Supabase dashboard, never an email) and an authorization reference, for example the approval issue or PR comment URL.
5. **Review.** A second person reviews the filled statement before it runs. The operator who runs it records their identity.

The statement aborts unless every check passes, then writes the role and its audit event in one transaction. The audit `actor_user_id` is the authorizing executive's Supabase Auth user ID.

```sql
-- REQUIRES EXECUTIVE AUTHORIZATION. DO NOT RUN WITHOUT IT.
-- Placeholders: <PRINCIPAL_UUID>, <AUTHORIZER_UUID>, <AUTHORIZATION_REFERENCE>, <EXECUTED_BY>.
-- Never select a principal by email.
begin;

do $$
declare
  v_principal uuid := '<PRINCIPAL_UUID>'::uuid;
  v_authorizer uuid := '<AUTHORIZER_UUID>'::uuid;
  v_reference text := '<AUTHORIZATION_REFERENCE>';
  v_executed_by text := '<EXECUTED_BY>';
begin
  if v_reference like '<%' or v_executed_by like '<%' or length(trim(v_reference)) = 0 then
    raise exception 'authorization reference and executing operator are required';
  end if;

  if not exists (
    select 1
    from public.identity_principals p
    join public.identity_provider_subjects s on s.principal_id = p.id
    where p.id = v_principal and p.status = 'ACTIVE'
      and s.provider = 'SUPABASE_AUTH' and s.status = 'ACTIVE'
      and s.provider_subject = v_principal::text
  ) then
    raise exception 'principal is not an active Supabase Auth principal';
  end if;

  if not exists (select 1 from auth.users u where u.id = v_authorizer) then
    raise exception 'authorizer is not a Supabase Auth user';
  end if;

  if not exists (
    select 1 from auth.mfa_factors f
    where f.user_id = v_principal and f.factor_type = 'totp' and f.status = 'verified'
  ) then
    raise exception 'principal has no verified TOTP factor';
  end if;

  if not exists (
    select 1 from public.platform_audit_events e
    where e.actor_user_id = v_principal
      and e.event_type = 'admin.authorization.denied'
      and e.created_at > now() - interval '24 hours'
  ) then
    raise exception 'no recent AAL2 Admin sign-in evidence for principal';
  end if;

  if exists (
    select 1 from public.profiles p
    where p.id = v_principal and p.compliance_status in ('suspended', 'revoked')
  ) then
    raise exception 'principal account is suspended or revoked';
  end if;

  if exists (select 1 from public.user_roles r where r.user_id = v_principal) then
    raise exception 'principal already holds a role row; a replacement needs its own reviewed statement';
  end if;

  if exists (select 1 from public.user_roles r where r.role = 'super_admin') then
    raise exception 'a super_admin already exists';
  end if;

  insert into public.user_roles (user_id, role) values (v_principal, 'super_admin');

  insert into public.platform_audit_events
    (actor_user_id, event_type, resource_type, resource_id, request_id, metadata)
  values
    (v_authorizer, 'admin.super_admin.granted', 'user_role', v_principal::text, v_reference,
     jsonb_build_object('role', 'super_admin', 'method', 'reviewed_sql',
                        'executed_by', v_executed_by, 'authorization_reference', v_reference));
end
$$;

-- Evidence: exactly one super_admin role row and one matching audit event; otherwise roll back.
select r.user_id, r.role, r.created_at,
       (select count(*) from public.platform_audit_events e
         where e.event_type = 'admin.super_admin.granted'
           and e.resource_id = r.user_id::text) as grant_audit_events
from public.user_roles r
where r.role = 'super_admin';

commit;
```

After commit, the principal signs in again and loads the Admin dashboard. Retain these items as evidence with the authorization:
- the filled statement;
- the evidence query output;
- one successful Admin request.

**Revocation** uses the same review and authorization. In one transaction, delete the `user_roles` row and insert an `admin.super_admin.revoked` audit event.

**TARGET:** a governed, dual-controlled, audited API command replaces this manual procedure.

## Operational surfaces

Current and target admin surfaces include:

- operational overview;
- users/principals and user detail;
- organizations and roles;
- deposits;
- withdrawals;
- treasury/transfers;
- allocations;
- transactions/activity;
- security events;
- capability inventory;
- reconciliation and provider evidence.

## Executive overview

**CURRENT:** The admin home (`/dashboard`) is the Neptlium One executive overview. It reads only `GET /v1/admin/overview` ([route](../../apps/api/src/admin-routes.ts), [aggregation](../../apps/api/src/admin-overview.ts)), which sits behind the same Supabase Auth + exact `super_admin` chain as every admin route. Every panel carries its own `state` (`available`, `partial`, `unavailable`, `not_configured`) and a reason; a failing or slow source (6 s per-panel deadline) degrades only its panel, and a failed overview request renders every panel unavailable rather than failing the page. Reading the overview writes no audit row.

| Panel | Source |
| --- | --- |
| Product health | Server-side HTTP probes of endpoints configured in `NEPTLIUM_PRODUCT_HEALTH_TARGETS` ([product health](../../apps/api/src/product-health.ts)); 3 s probe timeout, 60 s in-memory cache per API instance, each result has `checked_at` and `freshness` (`fresh`/`stale`/`unavailable`). Unset targets report `not_configured`; nothing is probed. The Platform API entry reuses the `/v1/health` storage readiness ([api-health](../../apps/api/src/api-health.ts)). Reachability is not readiness. |
| Pending approvals | Exact counts of pending canonical withdrawals (`listCanonicalWithdrawals`, as `/v1/admin/withdrawals/pending/canonical`) and allocation requests in `pending_review` (`listAllocations`). Unknown counts are `null`, never zero. |
| Provider ingress | Verified Stripe and Alchemy webhook processing from `provider_webhook_inbox`, read with the server credential ([repository](../../apps/api/src/admin-repository.ts) `countProviderWebhooks`, `providerWebhookBoundary`). Per provider: exact counts by `processing_state` (PostgREST `HEAD` + `count=exact`; a missing or malformed `Content-Range` is unknown, not zero), counts by provider environment, the number of rows carrying a `last_error_code`, the oldest unprocessed (`received`/`processing`/`failed`) `received_at` and the most recent `processed_at`. Only `id`, `received_at` and `processed_at` are selected; payloads, event IDs, customer identifiers and error codes are never read. Per-provider `status`: `no_deliveries` only when every state count was read and is 0; `attention` for dead letters or an unprocessed delivery older than 15 minutes; `no_attention` when deliveries exist and both checks were read and are clear; otherwise `unknown`. Failed reads are listed in `unknown` and their values are `null`. Provider configuration is never shown as readiness, and a processed delivery is evidence only, not settlement, ledger posting or reconciliation. |
| Engineering | `not_configured` (`github_app_not_connected`) until a reviewed GitHub App credential exists. |
| Deployments | `not_configured` (`vercel_access_unavailable`). |
| Recent important events | Latest 10 rows of `platform_audit_events` (id, actor, event type, resource, time; no metadata), read with the server credential. |

## Financial truth boundary

**A database or UI status change does not prove financial execution.**

Approval, submission, provider observation, settlement and reconciliation are distinct. Admin controls must not label an operation as financially complete without the required durable evidence.

## Governed control model

Admin is a client of privileged API commands and canonical read models for:

- principal, organization, role, entitlement, and compliance investigation;
- deposit/withdrawal/transfer/allocation review queues;
- policy evaluation and approval evidence;
- reservations and execution-intent inspection;
- provider health and observation timelines;
- reconciliation runs, exceptions and resolutions;
- ledger/posting inspection without destructive mutation;
- webhook/job/dead-letter operations;
- security events and access review;
- capability/configuration state without secret disclosure.

## Control requirements

- Separate request, approval, execution and reconciliation permissions.
- Prevent self-approval where policy requires dual control.
- Bind decisions to immutable intent/proposal and policy versions.
- Require reason/evidence for rejection, suspension, override or exception resolution.
- Apply step-up authentication for high-risk actions when implemented.
- Apply idempotency and transition checks to every command.
- Record actor, role, request ID, before/after state, timestamp and safe metadata.
- Display provider-observed, canonical, pending, reserved, restricted, failed and unknown distinctly.
- Never expose service-role keys, provider credentials, access/refresh tokens or unnecessary personal data.

## Operator truth rules

- `approved` means authorization requirements passed, not execution.
- `submitted` means an idempotent instruction was accepted, not settlement.
- `observed` means provider/chain evidence exists, not canonical availability.
- `settled` requires the system's settlement criteria.
- `reconciled` requires matching governed evidence and canonical state.
- `configured` does not necessarily mean healthy, eligible or enabled.
- Unknown or unavailable state remains unknown or unavailable.
