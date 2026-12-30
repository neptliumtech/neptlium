\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','financial-rehearsal@example.invalid');
insert into public.transfer_aliases_v2(id,owner_id,alias,destination_type,destination_reference) values ('50000000-0000-4000-8000-000000000001','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','test','wallet','synthetic');
insert into public.funding_intents(id,owner_id,asset,network,amount_atomic,state,rail,environment,idempotency_key,request_digest) values ('30000000-0000-4000-8000-000000000001','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','USDC','ethereum',100,'created','crypto','test','funding-test','synthetic');
update public.funding_intents set state='provider_confirmed' where id='30000000-0000-4000-8000-000000000001';
select public.post_confirmed_funding_to_pending('30000000-0000-4000-8000-000000000001','test');
update public.funding_intents set state='reconciled' where id='30000000-0000-4000-8000-000000000001';
select public.make_reconciled_funding_available('30000000-0000-4000-8000-000000000001','test');
insert into public.transfer_executions(id,owner_id,asset,network,alias_id,rail,environment,idempotency_key,request_digest,amount_atomic)
select id,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','USDC','ethereum','50000000-0000-4000-8000-000000000001','crypto','test',id::text,'synthetic',80 from (values ('20000000-0000-4000-8000-000000000001'::uuid),('20000000-0000-4000-8000-000000000002'::uuid)) as t(id);
commit;
