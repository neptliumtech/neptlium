\set ON_ERROR_STOP on
-- Additive recovery regression: run after the protected concurrency suite.
do $$
declare
  customer uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  winner uuid := '20000000-0000-4000-8000-000000000001';
  loser uuid := '20000000-0000-4000-8000-000000000002';
  saved public.capital_reservations%rowtype;
begin
  select * into strict saved from public.capital_reservations;
  if saved.transfer_execution_id is distinct from winner
     or saved.owner_id is distinct from customer
     or saved.state is distinct from 'active'
     or saved.amount_atomic is distinct from 80
     or saved.idempotency_key is distinct from 'a'
     or public.reserve_transfer_capital(winner,'reconnect','a') is distinct from saved.id then
    raise exception 'incorrect durable reservation or retry result';
  end if;
  if not exists (select from public.transfer_executions where id=winner and state='reserved')
     or not exists (select from public.transfer_executions where id=loser and state='requested')
     or (select count(*) from public.capital_reservations) <> 1
     or (select count(*) from public.ledger_journals where source_type='transfer_reservation') <> 1
     or public.canonical_liability_balance(customer,'capital:available','USDC','ethereum') is distinct from 20
     or public.canonical_liability_balance(customer,'capital:reserved','USDC','ethereum') is distinct from 80 then
    raise exception 'incorrect persisted outcome after reconnect';
  end if;
  raise notice 'PASS: durable reservation replay and unchanged balances after reconnect';
end $$;
