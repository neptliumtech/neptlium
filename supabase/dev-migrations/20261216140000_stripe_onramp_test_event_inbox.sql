-- TEST evidence only; never used as authority to post ledger entries.
begin;
create table public.stripe_onramp_test_event_inbox (
  event_id text primary key check (event_id ~ '^evt_[A-Za-z0-9_]{1,196}$'),
  session_id text not null check (session_id ~ '^cos_[A-Za-z0-9_]{1,196}$'),
  provider_status text not null check (provider_status in ('initialized','requires_payment','fulfillment_processing','fulfillment_complete','rejected')),
  event_created bigint not null check (event_created >= 0),
  payload_digest text not null check (payload_digest ~ '^[a-f0-9]{64}$'),
  received_at timestamptz not null default now()
);
alter table public.stripe_onramp_test_event_inbox enable row level security;
revoke all on public.stripe_onramp_test_event_inbox from public, anon, authenticated, service_role, authenticator;
grant select on public.stripe_onramp_test_event_inbox to service_role;

-- A narrow definer function appends once, atomically. No update/delete authority.
create function public.record_stripe_onramp_test_event(
  p_event_id text, p_session_id text, p_status text, p_event_created bigint, p_payload_digest text
) returns text language plpgsql security definer set search_path = '' as $$
declare existing public.stripe_onramp_test_event_inbox%rowtype;
begin
  insert into public.stripe_onramp_test_event_inbox
    (event_id, session_id, provider_status, event_created, payload_digest)
  values (p_event_id, p_session_id, p_status, p_event_created, p_payload_digest)
  on conflict (event_id) do nothing;
  if found then return 'inserted'; end if;
  select * into strict existing from public.stripe_onramp_test_event_inbox where event_id = p_event_id;
  if existing.session_id is distinct from p_session_id
    or existing.provider_status is distinct from p_status
    or existing.event_created is distinct from p_event_created
    or existing.payload_digest is distinct from p_payload_digest then
    raise exception 'Onramp event identity conflict' using errcode = '23505';
  end if;
  return 'duplicate';
end;
$$;
revoke all on function public.record_stripe_onramp_test_event(text,text,text,bigint,text) from public, anon, authenticated, service_role, authenticator;
grant execute on function public.record_stripe_onramp_test_event(text,text,text,bigint,text) to service_role;
-- Reject leaked default ACLs and effective privileges inherited by runtime roles.
-- The only non-owner direct ACLs are service SELECT and EXECUTE, without grant options.
do $$
begin
  if exists (
    select 1 from (values ('anon'), ('authenticated'), ('authenticator')) as r(name)
    where pg_catalog.has_function_privilege(r.name::name,
      'public.record_stripe_onramp_test_event(text,text,text,bigint,text)','EXECUTE')
      or pg_catalog.has_table_privilege(r.name::name,'public.stripe_onramp_test_event_inbox',
        'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  ) or pg_catalog.has_table_privilege('service_role','public.stripe_onramp_test_event_inbox',
      'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    or exists (
      select 1 from pg_catalog.pg_class c
      cross join lateral pg_catalog.aclexplode(coalesce(c.relacl,pg_catalog.acldefault('r',c.relowner))) a
      where c.oid='public.stripe_onramp_test_event_inbox'::regclass and a.grantee<>c.relowner
        and (a.grantee<>'service_role'::regrole or a.privilege_type<>'SELECT' or a.is_grantable)
    ) or exists (
      select 1 from pg_catalog.pg_proc p
      cross join lateral pg_catalog.aclexplode(coalesce(p.proacl,pg_catalog.acldefault('f',p.proowner))) a
      where p.oid='public.record_stripe_onramp_test_event(text,text,text,bigint,text)'::regprocedure
        and a.grantee<>p.proowner
        and (a.grantee<>'service_role'::regrole or a.privilege_type<>'EXECUTE' or a.is_grantable)
    ) or exists (
    -- Inspect the complete transitive role graph, not just known-role pairs.
    -- No restricted principal may assume or inherit from any other role,
    -- including intermediate roles that inherit an owner's privileges. The
    -- sole exception is the non-inheriting, non-admin PostgREST transition
    -- to a runtime role already checked individually above.
    select 1 from pg_catalog.pg_roles p
    cross join pg_catalog.pg_roles t
    where p.rolname in ('anon','authenticated','service_role','authenticator')
      and p.oid<>t.oid
      and (pg_catalog.pg_has_role(p.oid,t.oid,'MEMBER')
        or pg_catalog.pg_has_role(p.oid,t.oid,'SET')
        or pg_catalog.pg_has_role(p.oid,t.oid,'USAGE'))
      and not (p.rolname='authenticator' and t.rolname in ('anon','authenticated','service_role')
        and pg_catalog.pg_has_role(p.oid,t.oid,'SET')
        and not pg_catalog.pg_has_role(p.oid,t.oid,'USAGE')
        and not pg_catalog.pg_has_role(p.oid,t.oid,'MEMBER WITH ADMIN OPTION'))
  ) or exists (
    select 1 from pg_catalog.pg_roles p where p.rolname in ('anon','authenticated','service_role','authenticator')
      and (p.rolsuper or p.rolcreaterole or p.rolcreatedb or p.rolreplication
        or (p.rolbypassrls and p.rolname<>'service_role'))
  ) or exists (
    -- Even implicit object-owner authority must be outside the runtime lanes.
    select 1 from pg_catalog.pg_roles p
    where p.rolname in ('anon','authenticated','service_role','authenticator')
      and (exists (select 1 from pg_catalog.pg_class c
        where c.oid in ('public.stripe_onramp_test_event_inbox'::regclass) and c.relowner=p.oid)
        or exists (select 1 from pg_catalog.pg_proc f
          where f.oid in ('public.record_stripe_onramp_test_event(text,text,text,bigint,text)'::regprocedure) and f.proowner=p.oid))
  ) or exists (
    -- No column ACL is needed: the reviewed table-level ACL is the only grant.
    select 1 from pg_catalog.pg_attribute a
    join pg_catalog.pg_class c on c.oid=a.attrelid
    cross join lateral pg_catalog.aclexplode(a.attacl) acl
    where c.oid in ('public.stripe_onramp_test_event_inbox'::regclass) and a.attnum>0 and not a.attisdropped
      and acl.grantee<>c.relowner
  ) then raise exception 'unsafe Onramp TEST inbox ACL'; end if;
end; $$;
commit;
