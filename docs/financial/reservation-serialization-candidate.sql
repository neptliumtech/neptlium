-- REVIEW ONLY: disposable PostgreSQL validation required. Not an active migration.
-- This corrects competing reservations under READ COMMITTED; other debit writers and isolation levels require verification.
begin;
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
commit;
