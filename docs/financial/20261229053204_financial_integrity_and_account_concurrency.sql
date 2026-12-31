begin;
-- NPT-FIN-001K: REVIEW ONLY. Never apply to hosted databases.
-- Promotion requires complete schema rehearsal, function parity and reversal policy acceptance.

create or replace function public.post_balanced_journal(
  p_owner_id uuid,
  p_source_type text,
  p_source_id uuid,
  p_request_id text,
  p_reversal_of uuid,
  p_postings jsonb
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_journal_id uuid;
  v_asset text;
  v_network text;
  v_debits numeric;
  v_credits numeric;
  v_invalid_count integer;
begin
  if p_owner_id is null or p_source_type is null or length(trim(p_source_type)) = 0 or p_request_id is null then
    raise exception 'journal identity is incomplete';
  end if;
  if jsonb_typeof(p_postings) is distinct from 'array' or jsonb_array_length(p_postings) < 2 then
    raise exception 'balanced journal requires at least two postings';
  end if;
  select count(*) into v_invalid_count
  from jsonb_array_elements(p_postings) p
  left join public.ledger_accounts a on a.id = (p.value->>'account_id')::uuid
  where a.id is null
     or (a.owner_id is distinct from p_owner_id
         and not (a.owner_id is null and a.account_class = 'asset' and a.account_code like 'treasury:%'))
     or a.asset is distinct from p.value->>'asset'
     or coalesce(a.network, '') is distinct from coalesce(p.value->>'network', '')
     or p.value->>'direction' not in ('debit','credit')
     or p.value->>'direction' is null
     or coalesce(p.value->>'amount_atomic','') !~ '^[1-9][0-9]{0,77}$';
  if v_invalid_count <> 0 then
    raise exception 'invalid ledger account, ownership, asset, network, direction or amount';
  end if;
  for v_asset, v_network in select distinct value->>'asset', coalesce(value->>'network', '') from jsonb_array_elements(p_postings)
  loop
    select
      coalesce(sum(case when value->>'direction' = 'debit' then (value->>'amount_atomic')::numeric else 0 end),0),
      coalesce(sum(case when value->>'direction' = 'credit' then (value->>'amount_atomic')::numeric else 0 end),0)
    into v_debits, v_credits
    from jsonb_array_elements(p_postings)
    where value->>'asset' = v_asset and coalesce(value->>'network', '') = v_network;
    if v_debits <> v_credits then raise exception 'unbalanced journal for asset % network %', v_asset, v_network; end if;
  end loop;
  if p_reversal_of is not null and not exists (
    select 1 from public.ledger_journals where id = p_reversal_of and owner_id = p_owner_id
  ) then raise exception 'reversal journal does not belong to owner'; end if;
  -- Compare multisets, including repeated lines. Account identity binds network.
  if p_reversal_of is not null and exists (
    with expected as (
      select account_id, case direction when 'debit' then 'credit' else 'debit' end,
             amount_atomic, asset::text
      from public.ledger_postings where journal_id = p_reversal_of
    ), actual as (
      select (value->>'account_id')::uuid, value->>'direction',
             (value->>'amount_atomic')::numeric, value->>'asset'
      from jsonb_array_elements(p_postings)
    )
    (select * from expected except all select * from actual)
    union all
    (select * from actual except all select * from expected)
  ) then raise exception 'reversal must invert original postings'; end if;
  insert into public.ledger_journals(owner_id, source_type, source_id, reversal_of, request_id)
  values (p_owner_id, p_source_type, p_source_id, p_reversal_of, p_request_id)
  returning id into v_journal_id;
  insert into public.ledger_postings(journal_id, account_id, direction, amount_atomic, asset)
  select v_journal_id, (value->>'account_id')::uuid, value->>'direction',
         (value->>'amount_atomic')::numeric, value->>'asset'
  from jsonb_array_elements(p_postings);
  return v_journal_id;
end;
$$;

create unique index ledger_journals_single_full_reversal on public.ledger_journals(reversal_of) where reversal_of is not null;

revoke all on function public.post_balanced_journal(uuid,text,uuid,text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.post_balanced_journal(uuid,text,uuid,text,uuid,jsonb) to service_role;

create or replace function public.reserve_transfer_capital(
  p_transfer_execution_id uuid,
  p_request_id text,
  p_idempotency_key text
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_transfer public.transfer_executions%rowtype;
  v_existing public.capital_reservations%rowtype;
  v_available_account uuid;
  v_reserved_account uuid;
  v_available numeric;
  v_journal uuid;
  v_reservation uuid;
  v_from_state public.transfer_execution_state;
begin
  -- The post-lock balance query must acquire a fresh snapshot.
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'reservation requires read committed' using errcode = '25000';
  end if;
  select * into v_transfer from public.transfer_executions where id = p_transfer_execution_id for update;
  if v_transfer.id is null then raise exception 'transfer not found'; end if;

  select * into v_existing from public.capital_reservations where transfer_execution_id = v_transfer.id;
  if v_existing.id is not null then
    if v_existing.idempotency_key is distinct from p_idempotency_key then
      raise exception 'transfer reservation idempotency conflict';
    end if;
    return v_existing.id;
  end if;

  -- AUTHORIZED is accepted only for migration compatibility with already-persisted rows.
  -- New transfers move directly from REQUESTED into a durable reservation.
  if v_transfer.state not in ('requested','authorized') then
    raise exception 'transfer must be requested before reservation';
  end if;
  v_from_state := v_transfer.state;

  -- Serialize competing reservations before reading the available balance.
  v_available_account := public.ensure_canonical_ledger_account(v_transfer.owner_id, 'capital:available', v_transfer.asset, v_transfer.network, 'liability');
  v_available := public.canonical_liability_balance(v_transfer.owner_id, 'capital:available', v_transfer.asset, v_transfer.network);
  if v_available < v_transfer.amount_atomic then raise exception 'insufficient available capital'; end if;

  v_reserved_account := public.ensure_canonical_ledger_account(v_transfer.owner_id, 'capital:reserved', v_transfer.asset, v_transfer.network, 'liability');
  v_journal := public.post_balanced_journal(
    v_transfer.owner_id,
    'transfer_reservation',
    v_transfer.id,
    p_request_id,
    null,
    jsonb_build_array(
      jsonb_build_object('account_id', v_available_account, 'direction', 'debit', 'amount_atomic', v_transfer.amount_atomic::text, 'asset', v_transfer.asset, 'network', v_transfer.network),
      jsonb_build_object('account_id', v_reserved_account, 'direction', 'credit', 'amount_atomic', v_transfer.amount_atomic::text, 'asset', v_transfer.asset, 'network', v_transfer.network)
    )
  );

  insert into public.capital_reservations(owner_id, transfer_execution_id, asset, network, amount_atomic, idempotency_key)
  values (v_transfer.owner_id, v_transfer.id, v_transfer.asset, v_transfer.network, v_transfer.amount_atomic, p_idempotency_key)
  returning id into v_reservation;

  update public.transfer_executions set state = 'reserved', updated_at = now() where id = v_transfer.id;
  perform public.record_transfer_execution_event(
    v_transfer.id, v_transfer.owner_id, null, 'system', 'transfer.reserved',
    v_from_state, 'reserved', p_request_id, p_idempotency_key
  );
  return v_reservation;
end;
$$;
revoke all on function public.reserve_transfer_capital(uuid,text,text) from public, anon, authenticated;
grant execute on function public.reserve_transfer_capital(uuid,text,text) to service_role;

-- REVIEW ONLY. Disposable rehearsal, not hosted migration.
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
declare v_id uuid; v_class text;
begin
  if p_account_class is null or p_account_class not in ('asset','liability','equity','income','expense','contra') then
    raise exception 'invalid account class';
  end if;
  insert into public.ledger_accounts(owner_id, account_code, asset, network, account_class)
  values (p_owner_id, p_account_code, p_asset, p_network, p_account_class)
  on conflict (owner_id, account_code, asset, (coalesce(network, ''))) do nothing;
  select id, account_class into v_id, v_class
  from public.ledger_accounts
  where owner_id is not distinct from p_owner_id
    and account_code = p_account_code
    and asset = p_asset
    and coalesce(network, '') = coalesce(p_network, '')
  for update;
  if v_id is null or v_class is distinct from p_account_class then
    raise exception 'ledger account identity or class mismatch';
  end if;
  return v_id;
end;
$$;
revoke all on function public.ensure_canonical_ledger_account(uuid,text,text,text,text) from public, anon, authenticated;
grant execute on function public.ensure_canonical_ledger_account(uuid,text,text,text,text) to service_role;
commit;
