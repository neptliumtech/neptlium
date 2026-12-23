-- Disposable PostgreSQL 17 only. Reuse the production-shaped identity and role fixture.
\set ON_ERROR_STOP on
\ir ../legacy-browser-authority/fixture.sql
\ir ../../migrations/20261202090000_contain_legacy_browser_write_authority.sql
create schema extensions;
create extension pgcrypto with schema extensions;
create type public.provider_environment as enum ('test','live');
create table public.funding_intents(
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id),
  environment public.provider_environment not null,
  asset text not null,
  network text,
  state text not null default 'created'
);
create table public.treasury_destinations(
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('stripe','circle')),
  environment public.provider_environment not null,
  provider_treasury_id text not null,
  asset text not null,
  network text,
  destination_type text not null check (destination_type in ('financial_account','custody_wallet')),
  status text not null default 'inactive',
  created_at timestamptz not null default now(),
  constraint treasury_destinations_status_check check (status in ('inactive','active','suspended','revoked'))
);
create table public.deposit_routes(
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id),
  funding_intent_id uuid not null references public.funding_intents(id),
  treasury_destination_id uuid not null references public.treasury_destinations(id),
  provider text not null,
  environment public.provider_environment not null,
  asset text not null,
  network text not null,
  deposit_address text not null,
  memo_or_tag text,
  status text not null default 'pending',
  unique(funding_intent_id)
);
alter table public.deposit_routes add constraint deposit_routes_provider_check check (provider in ('circle'));
create unique index deposit_routes_destination_unique
  on public.deposit_routes(provider, environment, network, deposit_address, coalesce(memo_or_tag, ''));
create table public.transfer_executions(id uuid primary key default gen_random_uuid());
create table public.settlement_evidence(
  id uuid primary key default gen_random_uuid(),
  funding_intent_id uuid references public.funding_intents(id),
  transfer_execution_id uuid references public.transfer_executions(id),
  source text not null,
  environment public.provider_environment not null,
  source_event_id text,
  tx_hash text,
  network text,
  asset text not null,
  address text,
  memo_or_tag text,
  amount_atomic numeric(78,0) not null,
  block_number numeric(78,0),
  confirmations integer,
  evidence_state text not null,
  observed_at timestamptz not null,
  raw_reference jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create table public.ledger_postings(id uuid primary key default gen_random_uuid(), marker text);
create function public.enforce_deposit_route_identity() returns trigger language plpgsql as $$
  begin return new; end
$$;
create trigger deposit_routes_identity_guard before insert or update on public.deposit_routes
  for each row execute function public.enforce_deposit_route_identity();
alter table public.treasury_destinations enable row level security;
revoke all on public.treasury_destinations from public, anon, authenticated, service_role;
grant select on public.treasury_destinations to service_role;
\ir ../../migrations/20260825082059_self_custody_treasury_principal_cutover.sql
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
\ir ../../migrations/20261223043639_treasury_server_authority.sql
