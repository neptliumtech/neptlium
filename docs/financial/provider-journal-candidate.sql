-- Isolated rehearsal only. No deployment, grants to approvers or enrollment here.
create schema provider_governance;
revoke all on schema provider_governance from public, anon, authenticated, service_role;

create table provider_governance.scope (
  singleton boolean primary key default true check (singleton),
  environment text unique not null check (environment in ('production','development'))
);
create table provider_governance.operators (
  principal uuid references public.identity_principals(id),
  operation text check (operation in ('privy.policy.create','alchemy.webhook.configure')),
  duty text check (duty in ('execute','approve','reconcile')),
  primary key(principal, operation, duty)
);
create table provider_governance.approvals (
  request_id text primary key check (request_id ~ '^[a-zA-Z0-9_-]{16,128}$'),
  environment text not null references provider_governance.scope(environment),
  operation text not null check (operation in ('privy.policy.create','alchemy.webhook.configure')),
  subject uuid not null references public.identity_principals(id),
  digest text not null check (digest ~ '^[a-f0-9]{64}$'),
  approver uuid not null references public.identity_principals(id) check (approver <> subject),
  approved_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null check (expires_at > approved_at and expires_at <= approved_at + interval '15 minutes')
);
create table provider_governance.events (
  request_id text references provider_governance.approvals(request_id),
  step smallint check (step between 1 and 3),
  outcome text not null,
  fence uuid not null,
  actor uuid not null references public.identity_principals(id),
  recorded_at timestamptz not null default clock_timestamp(),
  evidence_digest text,
  primary key (request_id, step),
  check ((step=1 and outcome='claimed') or (step=2 and outcome in ('succeeded','uncertain'))
    or (step=3 and outcome in ('applied','not_applied'))),
  check ((step=3) = (evidence_digest is not null) and evidence_digest ~ '^[a-f0-9]{64}$')
);
alter table provider_governance.scope enable row level security;
alter table provider_governance.operators enable row level security;
alter table provider_governance.approvals enable row level security;
alter table provider_governance.events enable row level security;
revoke all on all tables in schema provider_governance from public, anon, authenticated, service_role;

create function provider_governance.authorized(p_actor uuid, p_operation text, p_duty text)
returns boolean language sql stable set search_path = pg_catalog, pg_temp as $$
  select exists(select from provider_governance.operators o join public.identity_principals p
    on p.id=o.principal where o.principal=p_actor and p.status='ACTIVE'
    and o.operation=p_operation and o.duty=p_duty)
$$;

create function provider_governance.approve(p_request text,p_environment text,p_operation text,
  p_subject uuid,p_digest text,p_expiry timestamptz)
returns void language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare actor uuid := public.current_authenticated_principal_id();
begin
  if auth.jwt()->>'aal' is distinct from 'aal2' or actor is not distinct from p_subject
    or not provider_governance.authorized(actor,p_operation,'approve')
    or not provider_governance.authorized(p_subject,p_operation,'execute')
  then raise exception 'Independent approval required'; end if;
  insert into provider_governance.approvals(request_id,environment,operation,subject,digest,approver,expires_at)
    values(p_request,p_environment,p_operation,p_subject,p_digest,actor,p_expiry);
end
$$;

-- The unique insert is the claim. No lease expiry or takeover, even after a lost response.
create function public.provider_management_record(p_request text,p_environment text,p_operation text,
  p_subject uuid,p_digest text,p_fence uuid,p_outcome text)
returns boolean language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare a provider_governance.approvals;
begin
  select * into a from provider_governance.approvals where request_id=p_request
    and environment=p_environment and operation=p_operation and subject=p_subject
    and digest=p_digest for update;
  if not found or p_fence is null then return false; end if;
  if p_outcome='claimed' then
    if a.expires_at <= clock_timestamp()
      or not provider_governance.authorized(a.approver,a.operation,'approve')
      or not provider_governance.authorized(a.subject,a.operation,'execute')
    then return false; end if;
    insert into provider_governance.events(request_id,step,outcome,fence,actor)
      values(p_request,1,'claimed',p_fence,p_subject) on conflict do nothing;
  elsif p_outcome in ('succeeded','uncertain') then
    insert into provider_governance.events(request_id,step,outcome,fence,actor)
      select p_request,2,p_outcome,p_fence,p_subject
      where exists (select from provider_governance.events where request_id=p_request and step=1 and fence=p_fence)
        and not exists (select from provider_governance.events where request_id=p_request and step=3)
      on conflict do nothing;
  else return false; end if;
  return found;
end
$$;

create function provider_governance.reconcile(p_request text,p_fence uuid,p_outcome text,p_evidence text)
returns void language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare actor uuid := public.current_authenticated_principal_id();
  a provider_governance.approvals;
begin
  select * into a from provider_governance.approvals where request_id=p_request for update;
  if not found or auth.jwt()->>'aal' is distinct from 'aal2'
    or actor in (a.subject,a.approver)
    or not provider_governance.authorized(actor,a.operation,'reconcile')
    or not exists (select from provider_governance.events where request_id=p_request and step=1 and fence=p_fence)
    or exists (select from provider_governance.events where request_id=p_request and outcome='succeeded')
  then raise exception 'Independent reconciliation required'; end if;
  insert into provider_governance.events(request_id,step,outcome,fence,actor,evidence_digest)
    values(p_request,3,p_outcome,p_fence,actor,p_evidence);
end
$$;
revoke all on all functions in schema provider_governance from public, anon, authenticated, service_role;
revoke all on function public.provider_management_record(text,text,text,uuid,text,uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.provider_management_record(text,text,text,uuid,text,uuid,text) to service_role;
