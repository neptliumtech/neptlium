-- Synthetic signed-inbox shape, no real signature, RPC call, receipt or funds.
-- Historical RED: a correctly shaped observation for a different active
-- deposit route can be attached to a merely hash-matched signed event.
begin;
insert into public.deposit_routes(id,funding_intent_id,treasury_destination_id,environment,asset,network,deposit_address,status)
values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3','live','USDC','BASE','0x'||repeat('12',20),'active'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3','live','USDC','BASE','0x'||repeat('56',20),'active');
create temporary table signed_log_cases(seq integer, event_id text, activity jsonb, observations jsonb, accepted boolean);
do $seed$
declare
  tx text := '0x'||repeat('ab',32);
  bh text := '0x'||repeat('cd',32);
  token_contract text := '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
  topic text := '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
  amount_max text := '115792089237316195423570985008687907853269984665640564039457584007913129639935';
  amount_over text := '115792089237316195423570985008687907853269984665640564039457584007913129639936';
  log_a jsonb; log_b jsonb; activity_a jsonb; activity_b jsonb; obs_a jsonb; obs_b jsonb; forged_b jsonb; large_obs jsonb;
begin
  log_a := jsonb_build_object('transactionHash',tx,'address',token_contract,'blockHash',bh,
    'blockNumber','0x123','logIndex','0x1','removed',false,
    'topics',jsonb_build_array(topic,'0x'||repeat('0',24)||repeat('34',20),'0x'||repeat('0',24)||repeat('12',20)),
    'data','0x'||lpad('f4240',64,'0'));
  log_b := log_a||jsonb_build_object('logIndex','0x2','data','0x'||lpad('1e8480',64,'0'),
    'topics',jsonb_build_array(topic,'0x'||repeat('0',24)||repeat('34',20),'0x'||repeat('0',24)||repeat('56',20)));
  activity_a := jsonb_build_object('hash',tx,'category','token','log',log_a);
  activity_b := jsonb_build_object('hash',tx,'category','token','log',log_b);
  obs_a := jsonb_build_object(
    'canonical',false,'source','ALCHEMY','environment','LIVE','network','BASE','chainId',8453,'asset','USDC',
    'receiptStatus','SUCCESS','state','observed','transferType','ERC20','tokenDecimals',6,
    'transactionHash',tx,'txHash',tx,'blockHash',bh,'blockNumber','0x123','sender','0x'||repeat('34',20),
    'recipient','0x'||repeat('12',20),'address','0x'||repeat('12',20),'rawAtomicAmount','1000000','amountAtomic','1000000',
    'logIndex',1,'confirmations',2,'observedAt','2026-12-20T00:00:00Z','finalityState','CONFIRMING','tokenContract',token_contract,
    'depositRouteId','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','fundingIntentId','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
    'treasuryDestinationId','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3');
  forged_b := obs_a||jsonb_build_object('recipient','0x'||repeat('56',20),'address','0x'||repeat('56',20),
    'depositRouteId','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1','fundingIntentId','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
    'treasuryDestinationId','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3');
  obs_b := forged_b||jsonb_build_object('logIndex',2,'rawAtomicAmount','2000000','amountAtomic','2000000');
  large_obs := obs_a||jsonb_build_object('rawAtomicAmount',amount_max,'amountAtomic',amount_max);
  insert into signed_log_cases values
   (1,'fixture_log_wrong_route',jsonb_build_array(activity_a),jsonb_build_array(forged_b),false),
   (2,'fixture_log_wrong_amount',jsonb_build_array(activity_a),jsonb_build_array(obs_a||jsonb_build_object('rawAtomicAmount','1000001','amountAtomic','1000001')),false),
   (3,'fixture_log_wrong_index',jsonb_build_array(activity_a),jsonb_build_array(obs_a||jsonb_build_object('logIndex',2)),false),
   (4,'fixture_log_wrong_sender',jsonb_build_array(activity_a),jsonb_build_array(obs_a||jsonb_build_object('sender','0x'||repeat('78',20))),false),
   (5,'fixture_log_wrong_block_hash',jsonb_build_array(activity_a),jsonb_build_array(obs_a||jsonb_build_object('blockHash','0x'||repeat('ef',32))),false),
   (6,'fixture_log_wrong_block_number',jsonb_build_array(activity_a),jsonb_build_array(obs_a||jsonb_build_object('blockNumber','0x124')),false),
   (7,'fixture_log_missing',jsonb_build_array(activity_a-'log'),jsonb_build_array(obs_a),false),
   (8,'fixture_log_removed',jsonb_build_array(jsonb_set(activity_a,'{log,removed}','true')),jsonb_build_array(obs_a),false),
   (9,'fixture_log_wrong_contract',jsonb_build_array(jsonb_set(activity_a,'{log,address}',to_jsonb('0x'||repeat('99',20)))),jsonb_build_array(obs_a),false),
   (10,'fixture_log_wrong_transaction',jsonb_build_array(jsonb_set(activity_a,'{log,transactionHash}',to_jsonb('0x'||repeat('99',32)))),jsonb_build_array(obs_a),false),
   (11,'fixture_log_invalid_topics',jsonb_build_array(jsonb_set(activity_a,'{log,topics}','{}')),jsonb_build_array(obs_a),false),
   (12,'fixture_log_wrong_topic',jsonb_build_array(jsonb_set(activity_a,'{log,topics,0}',to_jsonb('0x'||repeat('ff',32)))),jsonb_build_array(obs_a),false),
   (13,'fixture_log_cross_item',jsonb_build_array(activity_a,activity_b),jsonb_build_array(forged_b),false),
   (14,'fixture_log_uint256_overflow',jsonb_build_array(activity_a),jsonb_build_array(obs_a||jsonb_build_object('rawAtomicAmount',amount_over,'amountAtomic',amount_over)),false),
   (15,'fixture_log_bad_data',jsonb_build_array(jsonb_set(activity_a,'{log,data}','"0x1"')),jsonb_build_array(obs_a),false),
   (16,'fixture_log_noncanonical_topic_address',jsonb_build_array(jsonb_set(activity_a,'{log,topics,2}',to_jsonb('0x'||repeat('f',24)||repeat('12',20)))),jsonb_build_array(obs_a),false),
   (17,'fixture_log_mixed_batch',jsonb_build_array(activity_a,activity_b),jsonb_build_array(obs_a,forged_b),false),
   (20,'fixture_log_exact',jsonb_build_array(activity_a),jsonb_build_array(obs_a),true),
   (21,'fixture_log_uint256_max',jsonb_build_array(jsonb_set(activity_a,'{log,data}',to_jsonb('0x'||repeat('f',64)))),jsonb_build_array(large_obs),true),
   (22,'fixture_log_two_same_tx',jsonb_build_array(activity_a,activity_b),jsonb_build_array(obs_a,obs_b),true),
   (23,'fixture_log_zero_index',jsonb_build_array(jsonb_set(activity_a,'{log,logIndex}','"0x00"')),jsonb_build_array(obs_a||jsonb_build_object('logIndex',0)),true),
   (24,'fixture_log_hex_normalization',
     jsonb_build_array(activity_a||jsonb_build_object('log',log_a||jsonb_build_object(
       'transactionHash',upper(tx),'blockHash',upper(bh),'address',upper(token_contract),'blockNumber','0x000123','logIndex','0x001',
       'topics',jsonb_build_array(upper(topic),upper('0x'||repeat('0',24)||repeat('34',20)),upper('0x'||repeat('0',24)||repeat('12',20)))))),
     jsonb_build_array(obs_a),true);
end $seed$;
insert into public.provider_webhook_inbox(provider,environment,provider_event_id,payload,payload_digest,signature_verified_at)
select 'alchemy','live',event_id,
 jsonb_build_object('id',event_id,'type','ADDRESS_ACTIVITY','createdAt','2026-12-20T00:00:00Z',
  'event',jsonb_build_object('network','BASE_MAINNET','activity',activity)),
 'synthetic-digest-'||event_id,clock_timestamp() from signed_log_cases;
create temporary table before_signed_inbox as
 select provider_event_id,payload,payload_digest,signature_verified_at from public.provider_webhook_inbox;
grant select on signed_log_cases to service_role;

set local role service_role;
do $regression$
declare item record; claim jsonb; result jsonb; disposition jsonb;
begin
  for item in select * from signed_log_cases order by seq loop
    claim := public.claim_provider_webhook_v2('alchemy','live',item.event_id);
    if claim->>'acquired' is distinct from 'true' or claim->>'token' is null then raise exception 'missing signed-log lease'; end if;
    disposition := jsonb_build_object('action','evidence_recorded','reason','receipt_validated_noncanonical_observations','observations',item.observations);
    if not item.accepted then
      begin
        perform public.finish_provider_webhook_v2('alchemy','live',item.event_id,(claim->>'token')::uuid,disposition);
        raise exception 'Alchemy unsigned log was accepted';
      exception when raise_exception then if sqlerrm <> 'observation signed log mismatch' then raise; end if; end;
      if not exists(select 1 from public.provider_webhook_inbox i where i.provider='alchemy' and i.environment='live'
          and i.provider_event_id=item.event_id and i.processing_state='processing' and i.lease_token=(claim->>'token')::uuid
          and i.attempts=1 and i.processed_at is null and i.disposition_reason is null and i.disposition_action is null) then
        raise exception 'rejected signed log changed lease or state';
      end if;
      if exists(select 1 from public.provider_observation_evidence_v2 o join public.provider_webhook_inbox i on o.inbox_id=i.id
        where i.provider_event_id=item.event_id) then raise exception 'rejected signed log produced evidence'; end if;
    else
      result := public.finish_provider_webhook_v2('alchemy','live',item.event_id,(claim->>'token')::uuid,disposition);
      if result->>'state' is distinct from 'processed' then raise exception 'exact signed log did not complete'; end if;
      claim := public.claim_provider_webhook_v2('alchemy','live',item.event_id);
      if claim->>'acquired' is distinct from 'false' or claim->>'state' is distinct from 'processed' then
        raise exception 'terminal signed log replay acquired another lease';
      end if;
    end if;
  end loop;
end $regression$;
reset role;
do $assert$
begin
  if (select count(*) from public.provider_observation_evidence_v2) <> 6 then raise exception 'unexpected exact signed-log evidence count'; end if;
  if exists(select 1 from public.provider_observation_evidence_v2 o join public.provider_webhook_inbox i on i.id=o.inbox_id
    join signed_log_cases c on c.event_id=i.provider_event_id where not c.accepted
      or o.environment<>'live' or o.evidence->'canonical' is distinct from 'false'::jsonb
      or not exists(select 1 from jsonb_array_elements(c.observations) expected(value) where expected.value=o.evidence)) then
    raise exception 'unexpected signed-log evidence content'; end if;
  if exists(select 1 from signed_log_cases c join public.provider_webhook_inbox i on i.provider_event_id=c.event_id
    where c.accepted and (i.processing_state<>'processed' or i.disposition_action<>'evidence_recorded' or i.lease_token is not null
      or (select count(*) from public.provider_observation_evidence_v2 o where o.inbox_id=i.id)<>jsonb_array_length(c.observations))) then
    raise exception 'exact signed-log event missing evidence'; end if;
  if exists(select provider_event_id,payload,payload_digest,signature_verified_at from public.provider_webhook_inbox
    except select * from before_signed_inbox) or (select count(*) from public.provider_webhook_inbox)<>(select count(*) from before_signed_inbox) then
    raise exception 'signed-log provenance changed'; end if;
  if exists(select 1 from public.ledger_journals) or exists(select 1 from public.ledger_postings)
    or exists(select 1 from public.subscriptions) or exists(select 1 from public.stripe_subscription_bindings) then
    raise exception 'signed-log event unexpectedly produced canonical records'; end if;
end $assert$;
rollback;
