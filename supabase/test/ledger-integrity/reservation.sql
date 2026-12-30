\set ON_ERROR_STOP on
create type public.transfer_execution_state as enum ('requested','authorized','reserved');
create table public.transfer_executions(id uuid primary key, owner_id uuid not null, asset text not null, network text, amount_atomic numeric(78,0) not null, state public.transfer_execution_state not null default 'requested', updated_at timestamptz default now());
create table public.capital_reservations(id uuid primary key default gen_random_uuid(), owner_id uuid not null, transfer_execution_id uuid unique references public.transfer_executions(id), asset text, network text, amount_atomic numeric(78,0), idempotency_key text, unique(owner_id,idempotency_key));
-- Audit event sink is deliberately reduced; production event authority is not tested here.
create function public.record_transfer_execution_event(uuid,uuid,uuid,text,text,public.transfer_execution_state,public.transfer_execution_state,text,text) returns void language plpgsql as $$ begin return; end $$;
create or replace function public.canonical_liability_balance(
  p_owner_id uuid,
  p_account_code text,
  p_asset text,
  p_network text
) returns numeric
language sql
security definer
stable
set search_path = public, pg_temp
as $$
  select coalesce(sum(case when p.direction = 'credit' then p.amount_atomic else -p.amount_atomic end), 0)
  from public.ledger_postings p
  join public.ledger_accounts a on a.id = p.account_id
  where a.owner_id = p_owner_id
    and a.account_code = p_account_code
    and a.account_class = 'liability'
    and a.asset = p_asset
    and coalesce(a.network, '') = coalesce(p_network, '');
$$;
create or replace function public.ensure_canonical_ledger_account(
  p_owner_id uuid,
  p_account_code text,
  p_asset text,
  p_network text,
  p_account_class text
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_id uuid;
begin
  if p_account_class not in ('asset','liability','equity','income','expense','contra') then
    raise exception 'invalid account class';
  end if;
  select id into v_id
  from public.ledger_accounts
  where owner_id is not distinct from p_owner_id
    and account_code = p_account_code
    and asset = p_asset
    and coalesce(network, '') = coalesce(p_network, '')
  for update;
  if v_id is null then
    insert into public.ledger_accounts(owner_id, account_code, asset, network, account_class)
    values (p_owner_id, p_account_code, p_asset, p_network, p_account_class)
    returning id into v_id;
  end if;
  return v_id;
end;
$$;
\ir ../../../docs/financial/reservation-serialization-candidate.sql
insert into public.ledger_accounts(id,owner_id,account_code,asset,network,account_class) values ('10000000-0000-4000-8000-000000000004',null,'treasury:test','USDC','ethereum','asset');
select public.post_balanced_journal('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','seed',gen_random_uuid(),'seed',null,'[{"account_id":"10000000-0000-4000-8000-000000000004","direction":"debit","amount_atomic":"100","asset":"USDC","network":"ethereum"},{"account_id":"10000000-0000-4000-8000-000000000001","direction":"credit","amount_atomic":"100","asset":"USDC","network":"ethereum"}]');
insert into public.transfer_executions(id,owner_id,asset,network,amount_atomic) values
('20000000-0000-4000-8000-000000000001','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','USDC','ethereum',80),
('20000000-0000-4000-8000-000000000002','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','USDC','ethereum',80);
