# Admin Operations

`apps/admin` is Neptlium's internal operational and control environment at `admin.neptlium.com`. It is not customer navigation and it is not itself a financial execution engine.

## Access

Supabase Auth is the active operator authentication and session authority. Admin server code sends the current Supabase access token to `api.neptlium.com`; the API resolves the `SUPABASE_AUTH` subject to a stable Neptlium principal and applies Neptlium-owned role and policy authorization.

An authenticated session alone does not grant admin or financial authority. Routes and commands require the appropriate Neptlium role, ownership/policy state, compliance state, and operation-specific authorization.

Supabase service-role credentials remain server-side infrastructure authority and never become operator credentials.

### Multi-factor authentication

**CURRENT (source):** every `/v1/admin/*` route requires a Supabase Auth session at Authenticator Assurance Level 2 (verified TOTP). `apps/api` reads the access token `aal` claim only after Supabase Auth `/auth/v1/user` has verified that same token and only when the token `sub` matches the verified subject; a missing, malformed or non-`aal2` claim fails closed with `403 admin_mfa_required` and an `admin.mfa.required` audit attempt, before the `super_admin` role check (`apps/api/src/authentication.ts`, `apps/api/src/admin-routes.ts`). `apps/admin` routes operators without a verified factor to `/mfa/enroll` and AAL1 sessions with a factor to `/mfa/challenge`; those redirects are guidance only and the API remains the enforcement point. MFA proves a stronger session, never administrative authority.

### Super administrator provisioning

**TRANSITION:** there is no in-product owner bootstrap, email-based grant or first-come `super_admin` assignment. A `super_admin` is provisioned out of band, and only for one exact principal UUID:

1. The operator signs in to Admin and completes MFA enrollment (the API will still deny access).
2. Executive authorization names the exact Neptlium principal UUID (for Supabase Auth principals this equals the Supabase Auth user ID). Never identify the principal by email alone.
3. An authorized operator runs the reviewed statement below against that UUID and retains evidence: the authorization record, the reviewed statement, the executing operator, timestamp, and the verification query output.

The template aborts unless the principal is an active `SUPABASE_AUTH` principal with a verified TOTP factor, holds no existing role row, and no `super_admin` exists (the database also enforces a single `super_admin`). If the principal already holds a role row (for example the onboarding `user` row), the API's role lookup fails closed on multiple rows, so replacing that row requires its own reviewed statement under the same authorization. Read-only inspection on 2026-12-02 found no `user_roles` rows in production or Dev, so the insert path applies today; re-verify immediately before execution.

**TARGET:** a governed, dual-controlled, audited API command replaces this manual procedure.

```sql
-- REQUIRES EXECUTIVE AUTHORIZATION. DO NOT RUN WITHOUT IT.
-- Replace <PRINCIPAL_UUID> with the exact authorized principal UUID. Never select by email.
begin;

do $$
declare
  v_principal uuid := '<PRINCIPAL_UUID>'::uuid;
begin
  if not exists (
    select 1
    from public.identity_principals p
    join public.identity_provider_subjects s on s.principal_id = p.id
    where p.id = v_principal
      and p.status = 'ACTIVE'
      and s.provider = 'SUPABASE_AUTH'
      and s.status = 'ACTIVE'
      and s.provider_subject = v_principal::text
  ) then
    raise exception 'principal is not an active Supabase Auth principal';
  end if;

  if not exists (
    select 1 from auth.mfa_factors f
    where f.user_id = v_principal and f.factor_type = 'totp' and f.status = 'verified'
  ) then
    raise exception 'principal has no verified TOTP factor';
  end if;

  if exists (select 1 from public.user_roles r where r.user_id = v_principal) then
    raise exception 'principal already holds a role row';
  end if;

  if exists (select 1 from public.user_roles r where r.role = 'super_admin') then
    raise exception 'a super_admin already exists';
  end if;

  insert into public.user_roles (user_id, role) values (v_principal, 'super_admin');
end
$$;

-- Evidence: must return exactly one row with role super_admin; otherwise roll back.
select user_id, role, created_at from public.user_roles where user_id = '<PRINCIPAL_UUID>'::uuid;

commit;
```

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
