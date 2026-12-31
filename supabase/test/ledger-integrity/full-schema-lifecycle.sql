\set ON_ERROR_STOP on
-- Disposable schema only; provider states are synthetic.
begin;
-- Separate network from the reservation fixture to avoid synthetic unbacked seed.
insert into auth.users(id,email) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','financial-rehearsal@example.invalid');
insert into public.transfer_aliases_v2(id,owner_id,alias,destination_type,destination_reference) values ('50000000-0000-4000-8000-000000000001','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','test','wallet','synthetic');
insert into public.funding_intents(id,owner_id,asset,network,amount_atomic,state,rail,environment,idempotency_key,request_digest) values ('30000000-0000-4000-8000-000000000001','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','USDC','base',100,'created','crypto','test','funding-test','synthetic');
do $$
declare f uuid := '30000000-0000-4000-8000-000000000001'; o uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; j uuid; t uuid := '40000000-0000-4000-8000-000000000001'; b record;
begin
  begin
    perform public.post_confirmed_funding_to_pending(f,'test');
    raise exception 'FAIL: unconfirmed funding accepted';
  exception when raise_exception then
    if sqlerrm is distinct from 'funding is not provider confirmed' then raise; end if;
  end;
  update public.funding_intents set state='provider_confirmed' where id=f;
  j := public.post_confirmed_funding_to_pending(f,'test');
  if j is distinct from public.post_confirmed_funding_to_pending(f,'retry') then raise exception 'FAIL: funding replay'; end if;
  select * into strict b from public.omnibus_backing_snapshot('USDC','base');
  if b.pending_treasury_atomic is distinct from 100 or b.customer_pending_claims_atomic is distinct from 100 or b.customer_settled_claims_atomic is distinct from 0 then raise exception 'FAIL: pending backing'; end if;
  begin
    perform public.make_reconciled_funding_available(f,'test');
    raise exception 'FAIL: premature availability';
  exception when raise_exception then
    if sqlerrm is distinct from 'funding must reconcile before availability' then raise; end if;
  end;
  update public.funding_intents set state='reconciled' where id=f;
  j := public.make_reconciled_funding_available(f,'test');
  if j is distinct from public.make_reconciled_funding_available(f,'retry') then raise exception 'FAIL: availability replay'; end if;
  insert into public.transfer_executions(id,owner_id,asset,network,alias_id,rail,environment,idempotency_key,request_digest,amount_atomic) values(t,o,'USDC','base','50000000-0000-4000-8000-000000000001','crypto','test',t::text,'synthetic',40);
  perform public.reserve_transfer_capital(t,'test','base-settle');
  begin
    perform public.settle_reserved_transfer(t,'test');
    raise exception 'FAIL: premature settlement';
  exception when raise_exception then
    if sqlerrm is distinct from 'provider settlement evidence must establish settled transfer before canonical settlement' then raise; end if;
  end;
  update public.transfer_executions set state='settled' where id=t;
  j := public.settle_reserved_transfer(t,'test');
  if j is distinct from public.settle_reserved_transfer(t,'retry') then raise exception 'FAIL: settlement replay'; end if;
  select * into strict b from public.omnibus_backing_snapshot('USDC','base');
  if b.reconciled_treasury_atomic is distinct from 60 or b.customer_settled_claims_atomic is distinct from 60 or b.customer_pending_claims_atomic is distinct from 0 or b.pending_treasury_atomic is distinct from 0 then raise exception 'FAIL: final backing'; end if;
  if public.canonical_liability_balance(o,'capital:available','USDC','base') is distinct from 60 or public.canonical_liability_balance(o,'capital:reserved','USDC','base') is distinct from 0 then raise exception 'FAIL: final balances'; end if;
  perform public.assert_omnibus_backing('USDC','base');
  raise notice 'PASS: funding pending, availability, settlement, replay and backing';
end $$;

do $$
declare o uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; t uuid := '40000000-0000-4000-8000-000000000002'; j uuid; b record;
begin
  insert into public.transfer_executions(id,owner_id,asset,network,alias_id,rail,environment,idempotency_key,request_digest,amount_atomic) values(t,o,'USDC','base','50000000-0000-4000-8000-000000000001','crypto','test',t::text,'synthetic',20);
  perform public.reserve_transfer_capital(t,'test','base-release');
  j := public.release_transfer_reservation(t,'test','cancelled');
  if j is distinct from public.release_transfer_reservation(t,'retry','cancelled') then raise exception 'FAIL: release replay'; end if;
  if public.canonical_liability_balance(o,'capital:available','USDC','base') is distinct from 60 or public.canonical_liability_balance(o,'capital:reserved','USDC','base') is distinct from 0 then raise exception 'FAIL: release balances'; end if;
  begin
    perform public.post_balanced_journal(o,'test-unbacked',gen_random_uuid(),'test',null,jsonb_build_array(
      jsonb_build_object('account_id',public.ensure_canonical_ledger_account(o,'test:asset','USDC','base','asset'),'direction','debit','amount_atomic','1','asset','USDC','network','base'),
      jsonb_build_object('account_id',public.ensure_canonical_ledger_account(o,'capital:available','USDC','base','liability'),'direction','credit','amount_atomic','1','asset','USDC','network','base')));
    perform public.assert_omnibus_backing('USDC','base');
    raise exception 'FAIL: unbacked claim accepted';
  exception when raise_exception then
    if sqlerrm is distinct from 'customer settled claims exceed reconciled treasury assets' then raise; end if;
  end;
  if exists(select 1 from public.ledger_journals where source_type='test-unbacked') then raise exception 'FAIL: backing rollback'; end if;
  perform public.assert_omnibus_backing('USDC','base');
  raise notice 'PASS: reservation release, replay, insufficient backing rejection and rollback';
end $$;

rollback;
