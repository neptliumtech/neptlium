-- Forward candidate: isolated local validation only. No hosted application or live execution authorized.
-- Keep SECURITY DEFINER creation and privilege fencing in one transaction.
begin;
create table public.stripe_onramp_sandbox_sessions (
  funding_intent_id uuid primary key references public.funding_intents(id) on delete restrict,
  owner_id uuid not null references public.identity_principals(id) on delete restrict,
  deposit_route_id uuid not null references public.deposit_routes(id) on delete restrict,
  wallet_address text not null check (wallet_address ~ '^0x[0-9a-fA-F]{40}$' and wallet_address !~* '^0x0{40}$'),
  environment text not null default 'test' check (environment = 'test'),
  stripe_session_id text unique check (stripe_session_id ~ '^cos_[A-Za-z0-9_]+$'),
  created_at timestamptz not null default now()
);
alter table public.stripe_onramp_sandbox_sessions enable row level security;
revoke all on public.stripe_onramp_sandbox_sessions from public, anon, authenticated, service_role, authenticator;

-- The initial stage is intentionally inert, even for an accidental call by
-- the migration owner. Consent-enforcing bodies and runtime grants are installed
-- together by the separate receipt migration; an interrupted rollout cannot mint.
create function public.reserve_stripe_onramp_sandbox(p_owner uuid, p_intent uuid, p_address text)
returns public.stripe_onramp_sandbox_sessions
language plpgsql security definer set search_path = ''
as $$
begin
  raise exception 'onramp consent migration required';
end; $$;
create function public.bind_stripe_onramp_sandbox(p_owner uuid,p_intent uuid,p_session text)
returns public.stripe_onramp_sandbox_sessions
language plpgsql security definer set search_path = ''
as $$
begin
  raise exception 'onramp consent migration required';
end; $$;
revoke all on function public.reserve_stripe_onramp_sandbox(uuid,uuid,text) from public, anon, authenticated, service_role, authenticator;
revoke all on function public.bind_stripe_onramp_sandbox(uuid,uuid,text) from public, anon, authenticated, service_role, authenticator;
-- Also reject effective permissions inherited from an unexpected default ACL.
do $$
begin
  if exists (
    select 1 from (values ('anon'), ('authenticated'), ('service_role'), ('authenticator')) as r(name)
    cross join (values ('public.reserve_stripe_onramp_sandbox(uuid,uuid,text)'),
                       ('public.bind_stripe_onramp_sandbox(uuid,uuid,text)')) as f(signature)
    where pg_catalog.has_function_privilege(r.name::name,f.signature,'EXECUTE')
  ) or exists (
    select 1 from (values ('anon'), ('authenticated'), ('service_role'), ('authenticator')) as r(name)
    where pg_catalog.has_table_privilege(r.name::name,'public.stripe_onramp_sandbox_sessions',
      'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  ) or exists (
    select 1 from pg_catalog.pg_class c
    cross join lateral pg_catalog.aclexplode(coalesce(c.relacl,pg_catalog.acldefault('r',c.relowner))) a
    where c.oid='public.stripe_onramp_sandbox_sessions'::regclass and a.grantee<>c.relowner
  ) or exists (
    select 1 from pg_catalog.pg_proc p
    cross join lateral pg_catalog.aclexplode(coalesce(p.proacl,pg_catalog.acldefault('f',p.proowner))) a
    where p.oid in ('public.reserve_stripe_onramp_sandbox(uuid,uuid,text)'::regprocedure,
                    'public.bind_stripe_onramp_sandbox(uuid,uuid,text)'::regprocedure)
      and a.grantee<>p.proowner
  ) or exists (
    -- Effective object privileges do not include non-inheriting SET ROLE paths.
    -- The gateway's intended SET ROLE memberships are preserved; browser roles
    -- must never assume the service role or the gateway itself.
    select 1 from (values ('anon'), ('authenticated')) as r(name)
    cross join (values ('service_role'), ('authenticator')) as t(name)
    where pg_catalog.pg_has_role(r.name::name,t.name,'SET')
  ) or exists (
    -- No column ACL is needed: the reviewed table-level ACL is the only grant.
    select 1 from pg_catalog.pg_attribute a
    join pg_catalog.pg_class c on c.oid=a.attrelid
    cross join lateral pg_catalog.aclexplode(a.attacl) acl
    where c.oid in ('public.stripe_onramp_sandbox_sessions'::regclass) and a.attnum>0 and not a.attisdropped
      and acl.grantee<>c.relowner
  ) then raise exception 'unsafe pre-consent runtime ACL'; end if;
end; $$;
commit;
