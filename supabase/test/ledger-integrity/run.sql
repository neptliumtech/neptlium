-- Database-level test for the canonical balances contract
-- (docs/financial/CANONICAL_BALANCES.md). Disposable database only:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/test/canonical-balances/run.sql

\set ON_ERROR_STOP on

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end
$$;

create schema auth;
create table auth.users (id uuid primary key);
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;

-- profiles reduced to the columns the trigger reads.
create table public.profiles (id uuid primary key references auth.users(id), provisioned_at timestamptz);

-- Ledger tables verbatim from 20260811161123_production_funding_treasury_transfer_foundation.sql.
create table public.ledger_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete restrict,
  account_code text not null,
  asset text not null,
  network text,
  account_class text not null check (account_class in ('asset','liability','equity','income','expense','contra')),
  created_at timestamptz not null default now()
);
create unique index ledger_accounts_identity_unique
  on public.ledger_accounts(owner_id, account_code, asset, coalesce(network, '')) nulls not distinct;
create table public.ledger_journals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete restrict,
  source_type text not null,
  source_id uuid not null,
  reversal_of uuid references public.ledger_journals(id) on delete restrict,
  posted_at timestamptz not null default now(),
  request_id text not null,
  unique(source_type, source_id)
);
create table public.ledger_postings (
  id uuid primary key default gen_random_uuid(),
  journal_id uuid not null references public.ledger_journals(id) on delete restrict,
  account_id uuid not null references public.ledger_accounts(id) on delete restrict,
  direction text not null check (direction in ('debit','credit')),
  amount_atomic numeric(78,0) not null check (amount_atomic > 0),
  asset text not null,
  created_at timestamptz not null default now()
);


\ir ../../../docs/financial/ledger-integrity-candidate.sql
insert into auth.users values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
insert into public.ledger_accounts(id,owner_id,account_code,asset,network,account_class) values
('10000000-0000-4000-8000-000000000001','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','capital:available','USDC','ethereum','liability'),
('10000000-0000-4000-8000-000000000002','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','capital:reserved','USDC','ethereum','liability'),
('10000000-0000-4000-8000-000000000003','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','capital:reserved','USDC','base','liability');
do $$
declare
  owner uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  original uuid;
  postings jsonb := '[{"account_id":"10000000-0000-4000-8000-000000000001","direction":"debit","amount_atomic":"100","asset":"USDC","network":"ethereum"},{"account_id":"10000000-0000-4000-8000-000000000002","direction":"credit","amount_atomic":"100","asset":"USDC","network":"ethereum"}]';
  invalid jsonb;
begin
  original := public.post_balanced_journal(owner,'test',gen_random_uuid(),'test',null,postings);
  invalid := jsonb_set(jsonb_set(postings,'{1,account_id}','"10000000-0000-4000-8000-000000000003"'),'{1,network}','"base"');
  begin
    perform public.post_balanced_journal(owner,'test',gen_random_uuid(),'test',null,invalid);
    raise exception 'FAIL: cross-network journal accepted';
  exception when raise_exception then
    if sqlerrm not like 'unbalanced journal for asset %' then raise; end if;
  end;
  postings := jsonb_set(jsonb_set(postings,'{0,direction}','"credit"'),'{1,direction}','"debit"');
  perform public.post_balanced_journal(owner,'reversal',gen_random_uuid(),'test',original,postings);
  begin
    perform public.post_balanced_journal(owner,'reversal',gen_random_uuid(),'test',original,postings);
    raise exception 'FAIL: duplicate reversal accepted';
  exception when unique_violation then
    if not exists(select 1 from public.ledger_journals where reversal_of=original) then raise; end if;
  end;
  if (select count(*) from public.ledger_journals) <> 2 then raise exception 'FAIL: journal rollback'; end if;
  if (select count(*) from public.ledger_postings) <> 4 then raise exception 'FAIL: posting rollback'; end if;
  if has_function_privilege('authenticated','public.post_balanced_journal(uuid,text,uuid,text,uuid,jsonb)','EXECUTE') or has_function_privilege('anon','public.post_balanced_journal(uuid,text,uuid,text,uuid,jsonb)','EXECUTE') then raise exception 'FAIL: browser execution'; end if;
  raise notice 'PASS: journal conservation, reversal uniqueness, rollback and grants';
end $$;
