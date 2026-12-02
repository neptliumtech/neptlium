-- Pre-containment legacy browser authority, reproduced from tracked history
-- and the read-only Production/Dev inspection of 2026-12-02:
--   * baseline table-wide grants and default privileges from
--     20260710104755_remote_schema.sql (ALL to anon/authenticated/service_role);
--   * SELECT-only browser grants left by 20260724045915 and 20260913052717;
--   * policies from 20260710104755, 20260710120000, 20260712010000,
--     20260716030000, 20260717130000 and 20260720190000 for the affected tables;
--   * audit_logs browser grants as observed in Dev (Production has none), so
--     the proof covers the wider exposure;
--   * current_authenticated_principal_id and assert_treasury_super_admin as last
--     defined in 20260913123000_supabase_auth_only_cutover.sql, with the live
--     EXECUTE grants (authenticated, service_role).
-- Tables are reduced to the columns the proof uses. Tables the migration names
-- but the proof does not exercise carry only an id column.
--
-- Run against a disposable PostgreSQL database only, as the postgres role so
-- that the default-privilege statements apply to tables it creates.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end
$$;

create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid
language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.jwt() returns jsonb
language sql stable
as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;

grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant execute on function auth.jwt() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;

-- Identity and authority tables used by the treasury actor check. These were
-- created with explicit browser revokes (20260825051902) or contained by #109.
create table public.identity_principals (id uuid primary key, status text not null default 'ACTIVE');
create table public.identity_provider_subjects (
  principal_id uuid not null references public.identity_principals(id),
  provider text not null,
  provider_subject text not null,
  status text not null default 'ACTIVE',
  primary key (provider, provider_subject)
);
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  compliance_status text default 'pending'
);
alter table public.identity_principals enable row level security;
alter table public.identity_provider_subjects enable row level security;
alter table public.profiles enable row level security;
create policy "profiles_select_own" on public.profiles for select using ((auth.uid() = id));
revoke all on table public.identity_principals, public.identity_provider_subjects from anon, authenticated;
grant all on table public.identity_principals, public.identity_provider_subjects to service_role;
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant all on table public.profiles to service_role;

-- Affected tables with the columns the proof exercises.
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  role text default 'user' not null,
  created_at timestamptz default now()
);
create table public.transfer_aliases (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references auth.users(id) on delete cascade,
  alias text not null,
  label text,
  asset text not null,
  network text not null,
  destination text not null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  constraint transfer_aliases_alias_unique unique (alias, asset, network)
);
create table public.withdrawal_addresses (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  asset text not null,
  network text not null,
  destination text not null,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.aliases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  alias text not null,
  created_at timestamptz default now()
);
create table public.user_deposit_intents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  chain text not null,
  expected_amount numeric,
  status text default 'pending',
  reference_code text,
  created_at timestamp default now()
);
create table public.trusted_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id text not null,
  user_agent text,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, device_id)
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  title text not null,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  role text,
  website text,
  industry text,
  country text,
  organization_size text,
  aum_range text,
  created_at timestamptz not null default now()
);
create table public.onboarding_drafts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  step_index integer not null default 0 check (step_index between 0 and 7),
  updated_at timestamptz not null default now()
);
create table public.payment_intents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  amount numeric,
  status text default 'pending'
);
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  full_name text,
  message text,
  created_at timestamptz not null default now()
);
create table public.assets (id uuid primary key default gen_random_uuid(), symbol text not null, name text not null);
create table public.market_signals (id uuid primary key default gen_random_uuid());
create table public.whale_signals (id uuid primary key default gen_random_uuid());
create table public.protocols (id uuid primary key default gen_random_uuid());
create table public.wallets (id uuid primary key default gen_random_uuid(), profile_id uuid);
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  action text,
  created_at timestamp default now()
);

-- Remaining legacy tables the migration names; shape is irrelevant to grants.
create table public.account_balances (id uuid primary key default gen_random_uuid());
create table public.custody_addresses (id uuid primary key default gen_random_uuid());
create table public.deposit_addresses (id uuid primary key default gen_random_uuid());
create table public.deposits (id uuid primary key default gen_random_uuid());
create table public.documents (id uuid primary key default gen_random_uuid());
create table public.investment_portfolios (id uuid primary key default gen_random_uuid());
create table public.ledger_entries (id uuid primary key default gen_random_uuid());
create table public.login_history (id uuid primary key default gen_random_uuid());
create table public.onchain_transactions (id uuid primary key default gen_random_uuid());
create table public.platform_deposit_addresses (id uuid primary key default gen_random_uuid());
create table public.risk_scores (id uuid primary key default gen_random_uuid());
create table public.strategies (id uuid primary key default gen_random_uuid());
create table public.theses (id uuid primary key default gen_random_uuid());
create table public.thesis_criteria (id uuid primary key default gen_random_uuid());
create table public.thesis_decisions (id uuid primary key default gen_random_uuid());
create table public.thesis_evaluations (id uuid primary key default gen_random_uuid());
create table public.thesis_evidence (id uuid primary key default gen_random_uuid());
create table public.thesis_revealed_observations (id uuid primary key default gen_random_uuid());
create table public.wallet_transactions (id uuid primary key default gen_random_uuid());
create table public.withdrawal_requests (id uuid primary key default gen_random_uuid());
create table public.yields (id uuid primary key default gen_random_uuid());
create table public.capital_allocation_requests (id uuid primary key default gen_random_uuid());
create table public.crypto_deposit_events (id uuid primary key default gen_random_uuid());
create table public.holdings (id uuid primary key default gen_random_uuid());
create table public.portfolios (id uuid primary key default gen_random_uuid());
create table public.provider_events (id uuid primary key default gen_random_uuid());
create table public.rebalancing_events (id uuid primary key default gen_random_uuid());
create table public.strategy_allocations (id uuid primary key default gen_random_uuid());
create table public.subscriptions (id uuid primary key default gen_random_uuid());
create table public.transactions (id uuid primary key default gen_random_uuid());

do $$
declare
  t record;
begin
  for t in
    select c.relname from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
  loop
    execute format('alter table public.%I enable row level security', t.relname);
  end loop;
end
$$;

-- Live policies on the affected tables (all roles {public}).
create policy "transfer_aliases_select_verified" on public.transfer_aliases
  for select using (verified_at is not null or auth.uid() = profile_id);
create policy "transfer_aliases_insert_own" on public.transfer_aliases
  for insert with check (auth.uid() = profile_id);
create policy "transfer_aliases_update_own" on public.transfer_aliases
  for update using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
create policy "transfer_aliases_delete_own" on public.transfer_aliases
  for delete using (auth.uid() = profile_id);

create policy "withdrawal_addresses_select_own" on public.withdrawal_addresses
  for select using (auth.uid() = profile_id);
create policy "withdrawal_addresses_insert_own" on public.withdrawal_addresses
  for insert with check (auth.uid() = profile_id);
create policy "withdrawal_addresses_update_own" on public.withdrawal_addresses
  for update using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
create policy "withdrawal_addresses_delete_own" on public.withdrawal_addresses
  for delete using (auth.uid() = profile_id);

create policy "Anyone can read aliases" on public.aliases for select using (true);
create policy "User can insert own alias" on public.aliases
  for insert with check ((auth.uid() = user_id));
create policy "User can update own alias" on public.aliases
  for update using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));

create policy "Users can insert own deposits" on public.user_deposit_intents
  for insert with check ((auth.uid() = user_id));
create policy "Users can view own deposits" on public.user_deposit_intents
  for select using ((auth.uid() = user_id));

create policy "trusted_devices_select_own" on public.trusted_devices
  for select using (auth.uid() = user_id);
create policy "trusted_devices_insert_own" on public.trusted_devices
  for insert with check (auth.uid() = user_id);
create policy "trusted_devices_update_own" on public.trusted_devices
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "notifications_select_own" on public.notifications
  for select using (auth.uid() = user_id);
create policy "notifications_insert_own" on public.notifications
  for insert with check (auth.uid() = user_id);
create policy "notifications_update_own" on public.notifications
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "organizations_select_own" on public.organizations
  for select using (auth.uid() = owner_id);
create policy "organizations_update_own" on public.organizations
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy "onboarding_drafts_select_own" on public.onboarding_drafts
  for select using (auth.uid() = user_id);
create policy "onboarding_drafts_insert_own" on public.onboarding_drafts
  for insert with check (auth.uid() = user_id);
create policy "onboarding_drafts_update_own" on public.onboarding_drafts
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "User can create payment intent" on public.payment_intents
  for insert with check ((auth.uid() = user_id));
create policy "User can view own payment intents" on public.payment_intents
  for select using ((auth.uid() = user_id));

create policy "leads_insert_public" on public.leads for insert with check (true);
create policy "leads_select_service_only" on public.leads for select using (false);

create policy "assets_select_all" on public.assets for select using (true);
create policy "market_signals_select_all" on public.market_signals for select using (true);
create policy "whale_signals_select_all" on public.whale_signals for select using (true);
create policy "protocols_select_all" on public.protocols for select using (true);

create policy "user_roles_select_own" on public.user_roles for select using ((auth.uid() = user_id));
create policy "wallets_select_own" on public.wallets for select using (auth.uid() = profile_id);

-- Live grants. SELECT, INSERT, UPDATE, DELETE (via ALL) to both browser roles:
grant all on table
  public.account_balances, public.aliases, public.assets, public.custody_addresses,
  public.deposit_addresses, public.deposits, public.documents, public.investment_portfolios,
  public.leads, public.ledger_entries, public.login_history, public.market_signals,
  public.notifications, public.onboarding_drafts, public.onchain_transactions,
  public.organizations, public.platform_deposit_addresses, public.protocols,
  public.risk_scores, public.strategies, public.theses, public.thesis_criteria,
  public.thesis_decisions, public.thesis_evaluations, public.thesis_evidence,
  public.thesis_revealed_observations, public.transfer_aliases, public.trusted_devices,
  public.user_deposit_intents, public.user_roles, public.wallet_transactions,
  public.wallets, public.whale_signals, public.withdrawal_addresses,
  public.withdrawal_requests, public.yields
to anon, authenticated, service_role;

-- SELECT-only to both browser roles:
grant select on table
  public.capital_allocation_requests, public.crypto_deposit_events, public.holdings,
  public.payment_intents, public.portfolios, public.provider_events,
  public.rebalancing_events, public.strategy_allocations, public.subscriptions,
  public.transactions
to anon, authenticated;
grant all on table
  public.capital_allocation_requests, public.crypto_deposit_events, public.holdings,
  public.payment_intents, public.portfolios, public.provider_events,
  public.rebalancing_events, public.strategy_allocations, public.subscriptions,
  public.transactions
to service_role;

-- audit_logs Dev drift.
grant select, insert, update on table public.audit_logs to authenticated;
grant all on table public.audit_logs to service_role;

-- Baseline default privileges (20260710104755_remote_schema.sql:2188-2211).
alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant all on sequences to anon, authenticated, service_role;

-- Treasury actor check as last defined (20260913123000), verbatim.
create or replace function public.current_authenticated_principal_id()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select ips.principal_id
  from public.identity_provider_subjects ips
  join public.identity_principals p on p.id = ips.principal_id
  where ips.provider = 'SUPABASE_AUTH'
    and ips.provider_subject = (select auth.uid())::text
    and ips.status = 'ACTIVE'
    and p.status = 'ACTIVE'
  limit 1
$$;

revoke all on function public.current_authenticated_principal_id() from public, anon;
grant execute on function public.current_authenticated_principal_id() to authenticated, service_role;

create or replace function public.assert_treasury_super_admin(p_actor_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_principal_id uuid := public.current_authenticated_principal_id();
begin
  if v_principal_id is null or v_principal_id is distinct from p_actor_id then
    raise exception 'treasury command actor does not match authenticated principal';
  end if;

  if not exists (
    select 1
    from public.user_roles r
    where r.user_id = v_principal_id
      and r.role = 'super_admin'
  ) then
    raise exception 'treasury command requires super_admin';
  end if;

  if exists (
    select 1
    from public.profiles p
    where p.id = v_principal_id
      and p.compliance_status in ('suspended', 'revoked')
  ) then
    raise exception 'treasury command actor is inactive';
  end if;
end
$$;

revoke all on function public.assert_treasury_super_admin(uuid) from public, anon;
grant execute on function public.assert_treasury_super_admin(uuid) to authenticated, service_role;

-- Principals: 1111 customer (role user), 2222 other customer, 3333 customer
-- without a draft, 5555 treasury super_admin.
insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'owner@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'other@example.test'),
  ('33333333-3333-4333-8333-333333333333', 'new@example.test'),
  ('55555555-5555-4555-8555-555555555555', 'treasury@example.test');
insert into public.identity_principals (id) values
  ('11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-222222222222'),
  ('33333333-3333-4333-8333-333333333333'),
  ('55555555-5555-4555-8555-555555555555');
insert into public.identity_provider_subjects (principal_id, provider, provider_subject)
select id, 'SUPABASE_AUTH', id::text from public.identity_principals;
insert into public.profiles (id, compliance_status)
select id, 'active' from public.identity_principals;
insert into public.user_roles (user_id, role) values
  ('11111111-1111-4111-8111-111111111111', 'user'),
  ('55555555-5555-4555-8555-555555555555', 'super_admin');

insert into public.transfer_aliases (profile_id, alias, asset, network, destination, verified_at) values
  ('11111111-1111-4111-8111-111111111111', 'owner', 'USDC', 'BASE', '0x1111', null),
  ('22222222-2222-4222-8222-222222222222', 'other', 'USDC', 'BASE', '0x2222', now());
insert into public.withdrawal_addresses (profile_id, label, asset, network, destination) values
  ('11111111-1111-4111-8111-111111111111', 'Cold wallet', 'USDC', 'BASE', '0x1111');
insert into public.aliases (user_id, alias) values
  ('22222222-2222-4222-8222-222222222222', 'other');
insert into public.trusted_devices (user_id, device_id) values
  ('11111111-1111-4111-8111-111111111111', 'device-1');
insert into public.notifications (id, user_id, category, title) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', '11111111-1111-4111-8111-111111111111', 'security', 'New sign-in'),
  ('aaaaaaaa-0000-4000-8000-00000000000b', '22222222-2222-4222-8222-222222222222', 'security', 'New sign-in');
insert into public.organizations (owner_id, name) values
  ('11111111-1111-4111-8111-111111111111', 'Owner Treasury');
insert into public.onboarding_drafts (user_id, step_index) values
  ('22222222-2222-4222-8222-222222222222', 1);
insert into public.assets (symbol, name) values ('USDC', 'USD Coin');
