-- Database-level authorization test for legacy browser write authority.
-- Usage (disposable database only, connected as postgres):
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/test/legacy-browser-authority/run.sql
-- Proves the exposure on the pre-containment state, applies the tracked
-- forward migration, then proves containment and preserved legitimate paths.

\set ON_ERROR_STOP on
\ir fixture.sql

-- Runs one statement as a browser or service role inside a subtransaction that
-- is always rolled back. Returns 'denied' or 'ok:<rows>'.
create function pg_temp.attempt(p_role text, p_subject text, p_sql text)
returns text
language plpgsql
as $$
declare
  affected bigint;
begin
  begin
    perform set_config('request.jwt.claim.sub', coalesce(p_subject, ''), true);
    perform set_config('role', p_role, true);
    execute p_sql;
    get diagnostics affected = row_count;
    raise exception using errcode = 'P0001', message = 'attempt:ok:' || affected;
  exception
    when insufficient_privilege then
      return 'denied';
    when raise_exception then
      if sqlerrm like 'attempt:ok:%' then
        return substr(sqlerrm, 9);
      end if;
      raise;
  end;
end;
$$;

create function pg_temp.expect(label text, actual text, expected text)
returns void
language plpgsql
as $$
begin
  if actual is distinct from expected then
    raise exception 'FAIL %: expected %, got %', label, expected, actual;
  end if;
  raise notice 'PASS %', label;
end;
$$;

-- Calls public.assert_treasury_super_admin as a browser role carrying the given
-- JWT claims, rolls back, and returns 'ok', 'denied' or the raised message.
create function pg_temp.treasury_assert(p_role text, p_subject text, p_claims jsonb, p_actor uuid)
returns text
language plpgsql
as $$
begin
  begin
    perform set_config('request.jwt.claim.sub', coalesce(p_subject, ''), true);
    perform set_config('request.jwt.claims', coalesce(p_claims::text, ''), true);
    perform set_config('role', p_role, true);
    perform public.assert_treasury_super_admin(p_actor);
    raise exception using errcode = 'P0001', message = 'treasury:ok';
  exception
    when insufficient_privilege then
      return 'denied';
    when raise_exception then
      if sqlerrm = 'treasury:ok' then
        return 'ok';
      end if;
      return sqlerrm;
  end;
end;
$$;

-- Pre-containment: the historical grants and policies permit the exposure.
select pg_temp.expect('before: owner can self-verify transfer alias',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$update public.transfer_aliases set verified_at = now() where profile_id = auth.uid()$q$),
  'ok:1');
select pg_temp.expect('before: owner can insert a pre-verified transfer alias',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$insert into public.transfer_aliases (profile_id, alias, asset, network, destination, verified_at)
       values (auth.uid(), 'forged', 'USDC', 'BASE', '0xf0', now())$q$),
  'ok:1');
select pg_temp.expect('before: anon reads verified transfer alias',
  pg_temp.attempt('anon', null, $q$select destination from public.transfer_aliases$q$),
  'ok:1');
select pg_temp.expect('before: owner can self-verify withdrawal address',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$update public.withdrawal_addresses set verified_at = now() where profile_id = auth.uid()$q$),
  'ok:1');
select pg_temp.expect('before: anon enumerates aliases',
  pg_temp.attempt('anon', null, $q$select user_id, alias from public.aliases$q$),
  'ok:1');
select pg_temp.expect('before: owner can insert deposit intent with chosen status',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$insert into public.user_deposit_intents (user_id, chain, status)
       values (auth.uid(), 'BASE', 'confirmed')$q$),
  'ok:1');
select pg_temp.expect('before: owner can forge trusted device evidence',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$insert into public.trusted_devices (user_id, device_id) values (auth.uid(), 'forged')$q$),
  'ok:1');
select pg_temp.expect('before: owner can insert own notification',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$insert into public.notifications (user_id, category, title)
       values (auth.uid(), 'system', 'Forged')$q$),
  'ok:1');
select pg_temp.expect('before: owner can rewrite notification title',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$update public.notifications set title = 'Rewritten' where user_id = auth.uid()$q$),
  'ok:1');
select pg_temp.expect('before: owner can update organization',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$update public.organizations set name = 'Renamed' where owner_id = auth.uid()$q$),
  'ok:1');
select pg_temp.expect('before: anon can insert leads',
  pg_temp.attempt('anon', null,
    $q$insert into public.leads (email) values ('anon@example.test')$q$),
  'ok:1');
select pg_temp.expect('before: super_admin treasury assert passes without aal2',
  pg_temp.treasury_assert('authenticated', '55555555-5555-4555-8555-555555555555',
    '{"aal":"aal1"}'::jsonb, '55555555-5555-4555-8555-555555555555'),
  'ok');

create table public.default_acl_probe_before (id integer);
select pg_temp.expect('before: new public tables inherit browser write grants',
  (has_table_privilege('anon', 'public.default_acl_probe_before', 'INSERT')
   and has_table_privilege('authenticated', 'public.default_acl_probe_before', 'UPDATE'))::text,
  'true');
drop table public.default_acl_probe_before;

-- Snapshot service_role grants and row counts to prove they are untouched.
create temp table service_role_grants_before as
  select table_name::text, privilege_type::text
  from information_schema.role_table_grants
  where table_schema = 'public' and grantee = 'service_role';
create temp table row_counts_before as
  select 'transfer_aliases' as t, count(*) as n from public.transfer_aliases
  union all select 'withdrawal_addresses', count(*) from public.withdrawal_addresses
  union all select 'aliases', count(*) from public.aliases
  union all select 'notifications', count(*) from public.notifications
  union all select 'organizations', count(*) from public.organizations
  union all select 'trusted_devices', count(*) from public.trusted_devices;

\ir ../../migrations/20261202090000_contain_legacy_browser_write_authority.sql

-- Destination self-verification and anonymous destination disclosure.
select pg_temp.expect('owner cannot insert transfer alias',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$insert into public.transfer_aliases (profile_id, alias, asset, network, destination, verified_at)
       values (auth.uid(), 'forged', 'USDC', 'BASE', '0xf0', now())$q$),
  'denied');
select pg_temp.expect('owner cannot update transfer alias',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$update public.transfer_aliases set verified_at = now() where profile_id = auth.uid()$q$),
  'denied');
select pg_temp.expect('owner cannot delete transfer alias',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$delete from public.transfer_aliases where profile_id = auth.uid()$q$),
  'denied');
select pg_temp.expect('anon cannot read transfer aliases',
  pg_temp.attempt('anon', null, $q$select destination from public.transfer_aliases$q$),
  'denied');
select pg_temp.expect('owner cannot read transfer aliases directly',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$select destination from public.transfer_aliases$q$),
  'denied');
select pg_temp.expect('owner cannot set verified_at on withdrawal addresses',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$update public.withdrawal_addresses set verified_at = now() where profile_id = auth.uid()$q$),
  'denied');
select pg_temp.expect('owner cannot insert withdrawal addresses',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$insert into public.withdrawal_addresses (profile_id, label, asset, network, destination)
       values (auth.uid(), 'x', 'USDC', 'BASE', '0xf0')$q$),
  'denied');

-- Alias enumeration and deposit intent status.
select pg_temp.expect('anon cannot read aliases',
  pg_temp.attempt('anon', null, $q$select user_id, alias from public.aliases$q$),
  'denied');
select pg_temp.expect('owner cannot insert aliases',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$insert into public.aliases (user_id, alias) values (auth.uid(), 'mine')$q$),
  'denied');
select pg_temp.expect('owner cannot insert user_deposit_intents',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$insert into public.user_deposit_intents (user_id, chain, status)
       values (auth.uid(), 'BASE', 'confirmed')$q$),
  'denied');

-- Security evidence.
select pg_temp.expect('owner cannot insert trusted_devices',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$insert into public.trusted_devices (user_id, device_id) values (auth.uid(), 'forged')$q$),
  'denied');
select pg_temp.expect('owner cannot update trusted_devices',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$update public.trusted_devices set last_seen_at = now() where user_id = auth.uid()$q$),
  'denied');
select pg_temp.expect('owner reads own trusted devices',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$select 1 from public.trusted_devices where user_id = auth.uid()$q$),
  'ok:1');

-- Notifications: read receipts only.
select pg_temp.expect('owner can mark own notification read',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$update public.notifications set read_at = now()
       where id = 'aaaaaaaa-0000-4000-8000-00000000000a'$q$),
  'ok:1');
select pg_temp.expect('owner cannot change notification title',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$update public.notifications set title = 'Rewritten' where user_id = auth.uid()$q$),
  'denied');
select pg_temp.expect('owner cannot mark another user''s notification read',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$update public.notifications set read_at = now()
       where id = 'aaaaaaaa-0000-4000-8000-00000000000b'$q$),
  'ok:0');
select pg_temp.expect('owner cannot insert notifications',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$insert into public.notifications (user_id, category, title)
       values (auth.uid(), 'system', 'Forged')$q$),
  'denied');
select pg_temp.expect('owner cannot delete notifications',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$delete from public.notifications where user_id = auth.uid()$q$),
  'denied');
select pg_temp.expect('authenticated cannot truncate notifications',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$truncate public.notifications$q$),
  'denied');
select pg_temp.expect('owner reads own notifications only',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$select 1 from public.notifications$q$),
  'ok:1');

-- Organizations: owner read projection only.
select pg_temp.expect('owner cannot update organization',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$update public.organizations set name = 'Renamed' where owner_id = auth.uid()$q$),
  'denied');
select pg_temp.expect('owner cannot insert organization',
  pg_temp.attempt('authenticated', '33333333-3333-4333-8333-333333333333',
    $q$insert into public.organizations (owner_id, name) values (auth.uid(), 'Self-made')$q$),
  'denied');
select pg_temp.expect('owner reads own organization',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$select 1 from public.organizations where owner_id = auth.uid()$q$),
  'ok:1');

-- Onboarding drafts remain an owner-scoped direct surface.
select pg_temp.expect('owner can save own onboarding draft',
  pg_temp.attempt('authenticated', '33333333-3333-4333-8333-333333333333',
    $q$insert into public.onboarding_drafts (user_id, data, step_index)
       values (auth.uid(), '{"firstName":"Ada"}'::jsonb, 1)$q$),
  'ok:1');
select pg_temp.expect('owner can update own onboarding draft',
  pg_temp.attempt('authenticated', '22222222-2222-4222-8222-222222222222',
    $q$update public.onboarding_drafts set step_index = 2 where user_id = auth.uid()$q$),
  'ok:1');
select pg_temp.expect('owner reads own onboarding draft',
  pg_temp.attempt('authenticated', '22222222-2222-4222-8222-222222222222',
    $q$select 1 from public.onboarding_drafts where user_id = auth.uid()$q$),
  'ok:1');
select pg_temp.expect('owner cannot write another user''s onboarding draft',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$insert into public.onboarding_drafts (user_id, step_index)
       values ('33333333-3333-4333-8333-333333333333', 1)$q$),
  'denied');
select pg_temp.expect('owner cannot update another user''s onboarding draft',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$update public.onboarding_drafts set step_index = 7
       where user_id = '22222222-2222-4222-8222-222222222222'$q$),
  'ok:0');
select pg_temp.expect('owner cannot delete onboarding drafts',
  pg_temp.attempt('authenticated', '22222222-2222-4222-8222-222222222222',
    $q$delete from public.onboarding_drafts where user_id = auth.uid()$q$),
  'denied');
select pg_temp.expect('anon has no onboarding draft access',
  pg_temp.attempt('anon', null, $q$select 1 from public.onboarding_drafts$q$),
  'denied');

-- Reference data and remaining anon surface.
select pg_temp.expect('anon can read assets reference data',
  pg_temp.attempt('anon', null, $q$select symbol from public.assets$q$),
  'ok:1');
select pg_temp.expect('anon cannot write assets reference data',
  pg_temp.attempt('anon', null, $q$update public.assets set name = 'x'$q$),
  'denied');
select pg_temp.expect('authenticated cannot write assets reference data',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$insert into public.assets (symbol, name) values ('X', 'X')$q$),
  'denied');
select pg_temp.expect('anon cannot insert into wallets',
  pg_temp.attempt('anon', null,
    $q$insert into public.wallets (profile_id) values ('11111111-1111-4111-8111-111111111111')$q$),
  'denied');
select pg_temp.expect('anon cannot read wallets',
  pg_temp.attempt('anon', null, $q$select 1 from public.wallets$q$),
  'denied');
select pg_temp.expect('anon cannot insert leads',
  pg_temp.attempt('anon', null,
    $q$insert into public.leads (email) values ('anon@example.test')$q$),
  'denied');
select pg_temp.expect('owner cannot insert payment intents',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$insert into public.payment_intents (user_id, amount) values (auth.uid(), 1)$q$),
  'denied');
select pg_temp.expect('authenticated cannot read audit logs',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$select 1 from public.audit_logs$q$),
  'denied');
select pg_temp.expect('authenticated cannot write audit logs',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$insert into public.audit_logs (user_id, action) values (auth.uid(), 'forged')$q$),
  'denied');
select pg_temp.expect('authenticated cannot change own role',
  pg_temp.attempt('authenticated', '11111111-1111-4111-8111-111111111111',
    $q$update public.user_roles set role = 'super_admin' where user_id = auth.uid()$q$),
  'denied');

-- Legitimate server paths are preserved.
select pg_temp.expect('service role still writes transfer aliases',
  pg_temp.attempt('service_role', null,
    $q$insert into public.transfer_aliases (profile_id, alias, asset, network, destination)
       values ('11111111-1111-4111-8111-111111111111', 'server', 'USDC', 'BASE', '0x5e')$q$),
  'ok:1');
select pg_temp.expect('service role still reads notifications',
  pg_temp.attempt('service_role', null, $q$select 1 from public.notifications$q$),
  'ok:2');
select pg_temp.expect('service role still writes notifications',
  pg_temp.attempt('service_role', null,
    $q$insert into public.notifications (user_id, category, title)
       values ('11111111-1111-4111-8111-111111111111', 'system', 'Server notice')$q$),
  'ok:1');
select pg_temp.expect('service role still updates organizations',
  pg_temp.attempt('service_role', null,
    $q$update public.organizations set name = 'Server rename'$q$),
  'ok:1');
select pg_temp.expect('service_role table grants unchanged',
  (select count(*)::text from (
     (select * from service_role_grants_before
      except
      select table_name::text, privilege_type::text from information_schema.role_table_grants
      where table_schema = 'public' and grantee = 'service_role')
     union all
     (select table_name::text, privilege_type::text from information_schema.role_table_grants
      where table_schema = 'public' and grantee = 'service_role'
      except
      select * from service_role_grants_before)
   ) as diff),
  '0');

-- Treasury commands require aal2.
select pg_temp.expect('treasury super admin assert fails without aal claim',
  pg_temp.treasury_assert('authenticated', '55555555-5555-4555-8555-555555555555',
    '{}'::jsonb, '55555555-5555-4555-8555-555555555555'),
  'treasury command requires multi-factor authentication (aal2)');
select pg_temp.expect('treasury super admin assert fails with aal1',
  pg_temp.treasury_assert('authenticated', '55555555-5555-4555-8555-555555555555',
    '{"aal":"aal1"}'::jsonb, '55555555-5555-4555-8555-555555555555'),
  'treasury command requires multi-factor authentication (aal2)');
select pg_temp.expect('treasury super admin assert passes with aal2',
  pg_temp.treasury_assert('authenticated', '55555555-5555-4555-8555-555555555555',
    '{"aal":"aal2"}'::jsonb, '55555555-5555-4555-8555-555555555555'),
  'ok');
select pg_temp.expect('non-super-admin fails even with aal2',
  pg_temp.treasury_assert('authenticated', '11111111-1111-4111-8111-111111111111',
    '{"aal":"aal2"}'::jsonb, '11111111-1111-4111-8111-111111111111'),
  'treasury command requires super_admin');
select pg_temp.expect('treasury actor mismatch fails even with aal2',
  pg_temp.treasury_assert('authenticated', '11111111-1111-4111-8111-111111111111',
    '{"aal":"aal2"}'::jsonb, '55555555-5555-4555-8555-555555555555'),
  'treasury command actor does not match authenticated principal');
select pg_temp.expect('anon cannot execute treasury assert',
  pg_temp.treasury_assert('anon', null,
    '{"aal":"aal2"}'::jsonb, '55555555-5555-4555-8555-555555555555'),
  'denied');
select pg_temp.expect('treasury assert keeps definer search path',
  (select array_to_string(p.proconfig, ',') || ':' || p.prosecdef::text
     from pg_proc p where p.oid = 'public.assert_treasury_super_admin(uuid)'::regprocedure),
  'search_path=pg_catalog, public:true');

-- Catalog state after containment.
select pg_temp.expect('only owner draft and read-receipt write policies remain',
  (select string_agg(tablename || ':' || policyname, ',' order by tablename, policyname)
     from pg_policies
     where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')),
  'notifications:notifications_update_own,onboarding_drafts:onboarding_drafts_insert_own,onboarding_drafts:onboarding_drafts_update_own');
select pg_temp.expect('public-read policies remain on reference tables only',
  (select string_agg(tablename, ',' order by tablename)
     from pg_policies
     where schemaname = 'public' and cmd = 'SELECT' and qual = 'true'),
  'assets,market_signals,protocols,whale_signals');
select pg_temp.expect('browser roles hold no table write privilege except own onboarding draft',
  (select string_agg(grantee || ':' || table_name || ':' || privilege_type, ','
                     order by grantee, table_name, privilege_type)
     from information_schema.role_table_grants
     where table_schema = 'public' and grantee in ('anon', 'authenticated')
       and privilege_type <> 'SELECT'),
  'authenticated:onboarding_drafts:INSERT,authenticated:onboarding_drafts:UPDATE');
select pg_temp.expect('authenticated column write privilege is notifications.read_at only',
  (select string_agg(table_name || '.' || column_name || ':' || privilege_type, ','
                     order by table_name, column_name, privilege_type)
     from information_schema.column_privileges
     where table_schema = 'public' and grantee = 'authenticated'
       and privilege_type <> 'SELECT' and table_name <> 'onboarding_drafts'),
  'notifications.read_at:UPDATE');
select pg_temp.expect('anon reads reference tables only',
  (select string_agg(table_name || ':' || privilege_type, ',' order by table_name)
     from information_schema.role_table_grants
     where table_schema = 'public' and grantee = 'anon'),
  'assets:SELECT,market_signals:SELECT,protocols:SELECT,whale_signals:SELECT');
select pg_temp.expect('browser roles hold nothing on contained legacy tables',
  (select count(*)::text from information_schema.role_table_grants
     where table_schema = 'public' and grantee in ('anon', 'authenticated')
       and table_name in ('transfer_aliases', 'withdrawal_addresses', 'aliases',
                          'user_deposit_intents', 'audit_logs')),
  '0');
select pg_temp.expect('row level security remains enabled on every public table',
  (select count(*)::text from pg_class
     where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity),
  '0');
select pg_temp.expect('no rows were removed or added by containment',
  (select count(*)::text from row_counts_before b
     where b.n <> case b.t
       when 'transfer_aliases' then (select count(*) from public.transfer_aliases)
       when 'withdrawal_addresses' then (select count(*) from public.withdrawal_addresses)
       when 'aliases' then (select count(*) from public.aliases)
       when 'notifications' then (select count(*) from public.notifications)
       when 'organizations' then (select count(*) from public.organizations)
       when 'trusted_devices' then (select count(*) from public.trusted_devices)
     end),
  '0');
select pg_temp.expect('verified transfer alias state unchanged',
  (select count(*)::text from public.transfer_aliases where verified_at is not null),
  '1');

-- New public tables no longer inherit browser grants; service_role still does.
create table public.default_acl_probe_after (id integer);
select pg_temp.expect('new public tables grant nothing to browser roles by default',
  (select count(*)::text from information_schema.role_table_grants
     where table_schema = 'public' and table_name = 'default_acl_probe_after'
       and grantee in ('anon', 'authenticated')),
  '0');
select pg_temp.expect('new public tables keep service_role default grants',
  has_table_privilege('service_role', 'public.default_acl_probe_after', 'INSERT')::text,
  'true');
drop table public.default_acl_probe_after;
