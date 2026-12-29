\set ON_ERROR_STOP on
-- Reduced fixture: provider evidence states are injected, not authenticated here.
alter type public.transfer_execution_state add value 'settled';
alter type public.transfer_execution_state add value 'failed';
alter type public.transfer_execution_state add value 'cancelled';
alter type public.transfer_execution_state add value 'submitted';
alter type public.transfer_execution_state add value 'pending_approval';
alter type public.transfer_execution_state add value 'approved';
alter table public.capital_reservations add column state text not null default 'active', add column settled_at timestamptz, add column released_at timestamptz;
create table public.funding_intents(id uuid primary key, owner_id uuid not null, asset text not null, network text, amount_atomic numeric(78,0), state text not null, updated_at timestamptz default now());
create or replace function public.ensure_treasury_ledger_account(
  p_account_code text,
  p_asset text,
  p_network text
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_account_code not in ('treasury:pending','treasury:reconciled') then
    raise exception 'invalid treasury account code';
  end if;
  return public.ensure_canonical_ledger_account(null, p_account_code, p_asset, p_network, 'asset');
end;
$$;
create or replace function public.omnibus_backing_snapshot(
  p_asset text,
  p_network text
) returns table(
  reconciled_treasury_atomic numeric,
  pending_treasury_atomic numeric,
  customer_settled_claims_atomic numeric,
  customer_pending_claims_atomic numeric
)
language sql
security definer
stable
set search_path = public, pg_temp
as $$
  with account_balances as (
    select a.owner_id, a.account_code, a.account_class,
      coalesce(sum(case
        when a.account_class = 'asset' and p.direction = 'debit' then p.amount_atomic
        when a.account_class = 'asset' and p.direction = 'credit' then -p.amount_atomic
        when a.account_class = 'liability' and p.direction = 'credit' then p.amount_atomic
        when a.account_class = 'liability' and p.direction = 'debit' then -p.amount_atomic
        else 0 end), 0) as balance
    from public.ledger_accounts a
    left join public.ledger_postings p on p.account_id = a.id
    where a.asset = p_asset and coalesce(a.network, '') = coalesce(p_network, '')
    group by a.id, a.owner_id, a.account_code, a.account_class
  )
  select
    coalesce(sum(balance) filter (where owner_id is null and account_code = 'treasury:reconciled'), 0),
    coalesce(sum(balance) filter (where owner_id is null and account_code = 'treasury:pending'), 0),
    coalesce(sum(balance) filter (where owner_id is not null and account_code in ('capital:available','capital:reserved','capital:restricted')), 0),
    coalesce(sum(balance) filter (where owner_id is not null and account_code = 'capital:pending'), 0)
  from account_balances;
$$;
create or replace function public.assert_omnibus_backing(p_asset text, p_network text) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v record;
begin
  select * into v from public.omnibus_backing_snapshot(p_asset, p_network);
  if v.customer_settled_claims_atomic > v.reconciled_treasury_atomic then
    raise exception 'customer settled claims exceed reconciled treasury assets';
  end if;
  if v.customer_pending_claims_atomic > v.pending_treasury_atomic then
    raise exception 'customer pending claims exceed provider-confirmed treasury pending assets';
  end if;
end;
$$;
create or replace function public.post_confirmed_funding_to_pending(
  p_funding_intent_id uuid,
  p_request_id text
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_intent public.funding_intents%rowtype;
  v_treasury_pending uuid;
  v_customer_pending uuid;
  v_journal uuid;
begin
  select * into v_intent from public.funding_intents where id = p_funding_intent_id for update;
  if v_intent.id is null then raise exception 'funding intent not found'; end if;
  if v_intent.state = 'ledger_posted' then
    select id into v_journal from public.ledger_journals
      where source_type = 'funding_provider_confirmation' and source_id = v_intent.id;
    return v_journal;
  end if;
  if v_intent.state <> 'provider_confirmed' then raise exception 'funding is not provider confirmed'; end if;
  if v_intent.amount_atomic is null or v_intent.amount_atomic <= 0 then raise exception 'funding amount unavailable'; end if;
  v_treasury_pending := public.ensure_treasury_ledger_account('treasury:pending', v_intent.asset, v_intent.network);
  v_customer_pending := public.ensure_canonical_ledger_account(v_intent.owner_id, 'capital:pending', v_intent.asset, v_intent.network, 'liability');
  v_journal := public.post_balanced_journal(
    v_intent.owner_id, 'funding_provider_confirmation', v_intent.id, p_request_id, null,
    jsonb_build_array(
      jsonb_build_object('account_id', v_treasury_pending, 'direction', 'debit', 'amount_atomic', v_intent.amount_atomic::text, 'asset', v_intent.asset, 'network', v_intent.network),
      jsonb_build_object('account_id', v_customer_pending, 'direction', 'credit', 'amount_atomic', v_intent.amount_atomic::text, 'asset', v_intent.asset, 'network', v_intent.network)
    )
  );
  update public.funding_intents set state = 'ledger_posted', updated_at = now() where id = v_intent.id;
  return v_journal;
end;
$$;
create or replace function public.make_reconciled_funding_available(
  p_funding_intent_id uuid,
  p_request_id text
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_intent public.funding_intents%rowtype;
  v_treasury_pending uuid;
  v_treasury_reconciled uuid;
  v_customer_pending uuid;
  v_customer_available uuid;
  v_journal uuid;
begin
  select * into v_intent from public.funding_intents where id = p_funding_intent_id for update;
  if v_intent.id is null then raise exception 'funding intent not found'; end if;
  if v_intent.state = 'available' then
    select id into v_journal from public.ledger_journals where source_type = 'funding_available' and source_id = v_intent.id;
    return v_journal;
  end if;
  if v_intent.state <> 'reconciled' then raise exception 'funding must reconcile before availability'; end if;
  v_treasury_pending := public.ensure_treasury_ledger_account('treasury:pending', v_intent.asset, v_intent.network);
  v_treasury_reconciled := public.ensure_treasury_ledger_account('treasury:reconciled', v_intent.asset, v_intent.network);
  v_customer_pending := public.ensure_canonical_ledger_account(v_intent.owner_id, 'capital:pending', v_intent.asset, v_intent.network, 'liability');
  v_customer_available := public.ensure_canonical_ledger_account(v_intent.owner_id, 'capital:available', v_intent.asset, v_intent.network, 'liability');
  v_journal := public.post_balanced_journal(
    v_intent.owner_id, 'funding_available', v_intent.id, p_request_id, null,
    jsonb_build_array(
      jsonb_build_object('account_id', v_treasury_pending, 'direction', 'credit', 'amount_atomic', v_intent.amount_atomic::text, 'asset', v_intent.asset, 'network', v_intent.network),
      jsonb_build_object('account_id', v_treasury_reconciled, 'direction', 'debit', 'amount_atomic', v_intent.amount_atomic::text, 'asset', v_intent.asset, 'network', v_intent.network),
      jsonb_build_object('account_id', v_customer_pending, 'direction', 'debit', 'amount_atomic', v_intent.amount_atomic::text, 'asset', v_intent.asset, 'network', v_intent.network),
      jsonb_build_object('account_id', v_customer_available, 'direction', 'credit', 'amount_atomic', v_intent.amount_atomic::text, 'asset', v_intent.asset, 'network', v_intent.network)
    )
  );
  update public.funding_intents set state = 'available', updated_at = now() where id = v_intent.id;
  perform public.assert_omnibus_backing(v_intent.asset, v_intent.network);
  return v_journal;
end;
$$;
create or replace function public.settle_reserved_transfer(
  p_transfer_execution_id uuid,
  p_request_id text
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_transfer public.transfer_executions%rowtype;
  v_reservation public.capital_reservations%rowtype;
  v_customer_reserved uuid;
  v_treasury_reconciled uuid;
  v_journal uuid;
begin
  select * into v_transfer from public.transfer_executions where id = p_transfer_execution_id for update;
  select * into v_reservation from public.capital_reservations where transfer_execution_id = p_transfer_execution_id for update;
  if v_transfer.id is null or v_reservation.id is null then raise exception 'reserved transfer not found'; end if;
  if v_reservation.state = 'settled' then
    select id into v_journal from public.ledger_journals where source_type = 'transfer_settlement' and source_id = v_transfer.id;
    return v_journal;
  end if;
  if v_transfer.state <> 'settled' or v_reservation.state <> 'active' then
    raise exception 'provider settlement evidence must establish settled transfer before canonical settlement';
  end if;
  v_customer_reserved := public.ensure_canonical_ledger_account(v_transfer.owner_id, 'capital:reserved', v_transfer.asset, v_transfer.network, 'liability');
  v_treasury_reconciled := public.ensure_treasury_ledger_account('treasury:reconciled', v_transfer.asset, v_transfer.network);
  v_journal := public.post_balanced_journal(
    v_transfer.owner_id, 'transfer_settlement', v_transfer.id, p_request_id, null,
    jsonb_build_array(
      jsonb_build_object('account_id', v_customer_reserved, 'direction', 'debit', 'amount_atomic', v_transfer.amount_atomic::text, 'asset', v_transfer.asset, 'network', v_transfer.network),
      jsonb_build_object('account_id', v_treasury_reconciled, 'direction', 'credit', 'amount_atomic', v_transfer.amount_atomic::text, 'asset', v_transfer.asset, 'network', v_transfer.network)
    )
  );
  update public.capital_reservations set state = 'settled', settled_at = now() where id = v_reservation.id;
  perform public.assert_omnibus_backing(v_transfer.asset, v_transfer.network);
  return v_journal;
end;
$$;
create or replace function public.release_transfer_reservation(
  p_transfer_execution_id uuid,
  p_request_id text,
  p_terminal_state public.transfer_execution_state
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_transfer public.transfer_executions%rowtype;
  v_reservation public.capital_reservations%rowtype;
  v_available uuid;
  v_reserved uuid;
  v_journal uuid;
  v_from_state public.transfer_execution_state;
begin
  if p_terminal_state not in ('failed','cancelled') then raise exception 'invalid release terminal state'; end if;
  select * into v_transfer from public.transfer_executions where id = p_transfer_execution_id for update;
  select * into v_reservation from public.capital_reservations where transfer_execution_id = p_transfer_execution_id for update;
  if v_transfer.id is null or v_reservation.id is null then raise exception 'reserved transfer not found'; end if;
  if v_reservation.state = 'released' then
    select id into v_journal from public.ledger_journals
      where source_type = 'transfer_reservation_release' and source_id = v_transfer.id;
    return v_journal;
  end if;
  if v_reservation.state <> 'active' or v_transfer.state not in ('reserved','pending_approval','approved','submitted') then
    raise exception 'active reservation required';
  end if;
  if v_transfer.state = 'submitted' and p_terminal_state = 'cancelled' then
    raise exception 'submitted transfer cannot be locally cancelled; provider failure or reversal evidence is required';
  end if;
  v_from_state := v_transfer.state;

  v_available := public.ensure_canonical_ledger_account(v_transfer.owner_id, 'capital:available', v_transfer.asset, v_transfer.network, 'liability');
  v_reserved := public.ensure_canonical_ledger_account(v_transfer.owner_id, 'capital:reserved', v_transfer.asset, v_transfer.network, 'liability');
  v_journal := public.post_balanced_journal(
    v_transfer.owner_id, 'transfer_reservation_release', v_transfer.id, p_request_id, null,
    jsonb_build_array(
      jsonb_build_object('account_id', v_reserved, 'direction', 'debit', 'amount_atomic', v_transfer.amount_atomic::text, 'asset', v_transfer.asset, 'network', v_transfer.network),
      jsonb_build_object('account_id', v_available, 'direction', 'credit', 'amount_atomic', v_transfer.amount_atomic::text, 'asset', v_transfer.asset, 'network', v_transfer.network)
    )
  );
  update public.capital_reservations set state = 'released', released_at = now() where id = v_reservation.id;
  update public.transfer_executions set state = p_terminal_state, updated_at = now() where id = v_transfer.id;
  perform public.record_transfer_execution_event(
    v_transfer.id, v_transfer.owner_id, null, 'system', 'transfer.reservation_released',
    v_from_state, p_terminal_state, p_request_id, null
  );
  return v_journal;
end;
$$;
-- Separate network from the reservation fixture to avoid synthetic unbacked seed.
insert into public.funding_intents values ('30000000-0000-4000-8000-000000000001','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','USDC','base',100,'created',now());
do $$
declare f uuid := '30000000-0000-4000-8000-000000000001'; o uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; j uuid; t uuid := '40000000-0000-4000-8000-000000000001'; b record;
begin
  begin
    perform public.post_confirmed_funding_to_pending(f,'test');
    raise exception 'FAIL: unconfirmed funding accepted';
  exception when raise_exception then
    if sqlerrm <> 'funding is not provider confirmed' then raise; end if;
  end;
  update public.funding_intents set state='provider_confirmed' where id=f;
  j := public.post_confirmed_funding_to_pending(f,'test');
  if j is distinct from public.post_confirmed_funding_to_pending(f,'retry') then raise exception 'FAIL: funding replay'; end if;
  select * into b from public.omnibus_backing_snapshot('USDC','base');
  if b.pending_treasury_atomic <> 100 or b.customer_pending_claims_atomic <> 100 or b.customer_settled_claims_atomic <> 0 then raise exception 'FAIL: pending backing'; end if;
  begin
    perform public.make_reconciled_funding_available(f,'test');
    raise exception 'FAIL: premature availability';
  exception when raise_exception then
    if sqlerrm <> 'funding must reconcile before availability' then raise; end if;
  end;
  update public.funding_intents set state='reconciled' where id=f;
  j := public.make_reconciled_funding_available(f,'test');
  if j is distinct from public.make_reconciled_funding_available(f,'retry') then raise exception 'FAIL: availability replay'; end if;
  insert into public.transfer_executions(id,owner_id,asset,network,amount_atomic) values(t,o,'USDC','base',40);
  perform public.reserve_transfer_capital(t,'test','base-settle');
  begin
    perform public.settle_reserved_transfer(t,'test');
    raise exception 'FAIL: premature settlement';
  exception when raise_exception then
    if sqlerrm <> 'provider settlement evidence must establish settled transfer before canonical settlement' then raise; end if;
  end;
  update public.transfer_executions set state='settled' where id=t;
  j := public.settle_reserved_transfer(t,'test');
  if j is distinct from public.settle_reserved_transfer(t,'retry') then raise exception 'FAIL: settlement replay'; end if;
  select * into b from public.omnibus_backing_snapshot('USDC','base');
  if b.reconciled_treasury_atomic <> 60 or b.customer_settled_claims_atomic <> 60 or b.customer_pending_claims_atomic <> 0 or b.pending_treasury_atomic <> 0 then raise exception 'FAIL: final backing'; end if;
  if public.canonical_liability_balance(o,'capital:available','USDC','base') <> 60 or public.canonical_liability_balance(o,'capital:reserved','USDC','base') <> 0 then raise exception 'FAIL: final balances'; end if;
  perform public.assert_omnibus_backing('USDC','base');
  raise notice 'PASS: funding pending, availability, settlement, replay and backing';
end $$;

do $$
declare o uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; t uuid := '40000000-0000-4000-8000-000000000002'; j uuid; b record;
begin
  insert into public.transfer_executions(id,owner_id,asset,network,amount_atomic) values(t,o,'USDC','base',20);
  perform public.reserve_transfer_capital(t,'test','base-release');
  j := public.release_transfer_reservation(t,'test','cancelled');
  if j is distinct from public.release_transfer_reservation(t,'retry','cancelled') then raise exception 'FAIL: release replay'; end if;
  if public.canonical_liability_balance(o,'capital:available','USDC','base') <> 60 or public.canonical_liability_balance(o,'capital:reserved','USDC','base') <> 0 then raise exception 'FAIL: release balances'; end if;
  begin
    perform public.post_balanced_journal(o,'test-unbacked',gen_random_uuid(),'test',null,jsonb_build_array(
      jsonb_build_object('account_id',public.ensure_canonical_ledger_account(o,'test:asset','USDC','base','asset'),'direction','debit','amount_atomic','1','asset','USDC','network','base'),
      jsonb_build_object('account_id',public.ensure_canonical_ledger_account(o,'capital:available','USDC','base','liability'),'direction','credit','amount_atomic','1','asset','USDC','network','base')));
    perform public.assert_omnibus_backing('USDC','base');
    raise exception 'FAIL: unbacked claim accepted';
  exception when raise_exception then
    if sqlerrm <> 'customer settled claims exceed reconciled treasury assets' then raise; end if;
  end;
  if exists(select 1 from public.ledger_journals where source_type='test-unbacked') then raise exception 'FAIL: backing rollback'; end if;
  perform public.assert_omnibus_backing('USDC','base');
  raise notice 'PASS: reservation release, replay, insufficient backing rejection and rollback';
end $$;
