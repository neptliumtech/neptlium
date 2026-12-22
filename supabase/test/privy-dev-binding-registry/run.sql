-- Disposable PostgreSQL 17 only. Never run on hosted Supabase.
\set ON_ERROR_STOP on
set statement_timeout='25s';
do $fixture$
begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role bypassrls; end if;
end $fixture$;
create schema auth;
create table auth.users(id uuid primary key);
create table public.profiles(id uuid primary key, created_at timestamptz);
insert into auth.users values
 ('11111111-1111-4111-8111-111111111111'),
 ('22222222-2222-4222-8222-222222222222');
insert into public.profiles select id,now() from auth.users;
\ir ../../migrations/20260825051902_identity_principal_provider_subject_foundation.sql
\ir ../../dev-migrations/20261222120000_privy_dev_binding_registry_proposal.sql

do $$
declare p uuid; other uuid; count_rows int;
begin
  select principal_id into p from public.identity_provider_subjects
    where provider='SUPABASE_AUTH' and provider_subject='11111111-1111-4111-8111-111111111111';
  select principal_id into other from public.identity_provider_subjects
    where provider='SUPABASE_AUTH' and provider_subject='22222222-2222-4222-8222-222222222222';
  if p is null or other is null or p=other then raise exception 'identity fixture failed'; end if;
  insert into public.privy_dev_verified_bindings
    (principal_id,supabase_subject,app_id,privy_user_id,wallet_id,owner_quorum_id,address,expected_policy_ids,state,verified_at)
  values (p,'11111111-1111-4111-8111-111111111111','dev_fixture','did:privy:fixture',
    'wallet_fixture','quorum_fixture','0x1111111111111111111111111111111111111111',array['policy_fixture'],'verified',now());

  select count(*) into count_rows from public.read_verified_privy_development_bindings(p,'11111111-1111-4111-8111-111111111111','dev_fixture');
  if count_rows<>1 then raise exception 'valid binding not returned'; end if;
  select count(*) into count_rows from public.read_verified_privy_development_bindings(other,'22222222-2222-4222-8222-222222222222','dev_fixture');
  if count_rows<>0 then raise exception 'cross-principal leakage'; end if;
  select count(*) into count_rows from public.read_verified_privy_development_bindings(p,'22222222-2222-4222-8222-222222222222','dev_fixture');
  if count_rows<>0 then raise exception 'cross-subject leakage'; end if;
  -- A currently inactive identity must not retain read authority.
  update public.identity_provider_subjects set status='INACTIVE', revoked_at=now()
    where principal_id=p and provider='SUPABASE_AUTH';
  select count(*) into count_rows from public.read_verified_privy_development_bindings(p,'11111111-1111-4111-8111-111111111111','dev_fixture');
  if count_rows<>0 then raise exception 'inactive identity leaked binding'; end if;
  update public.identity_provider_subjects set status='ACTIVE', revoked_at=null
    where principal_id=p and provider='SUPABASE_AUTH';
  select count(*) into count_rows from public.read_verified_privy_development_bindings(p,'11111111-1111-4111-8111-111111111111','wrong_app');
  if count_rows<>0 then raise exception 'cross-app leakage'; end if;
  if has_table_privilege('service_role','public.privy_dev_verified_bindings','SELECT') or
     has_table_privilege('authenticated','public.privy_dev_verified_bindings','SELECT') or
     has_function_privilege('authenticated','public.read_verified_privy_development_bindings(uuid,uuid,text)','EXECUTE') or
     not has_function_privilege('service_role','public.read_verified_privy_development_bindings(uuid,uuid,text)','EXECUTE')
  then raise exception 'role grants unsafe'; end if;
  update public.privy_dev_verified_bindings set state='revoked',revoked_at=now(),verified_at=null where principal_id=p;
  select count(*) into count_rows from public.read_verified_privy_development_bindings(p,'11111111-1111-4111-8111-111111111111','dev_fixture');
  if count_rows<>0 then raise exception 'revoked binding leaked'; end if;
end $$;
select 'PRIVY DEV BINDING REGISTRY DISPOSABLE TEST PASS' as result;
