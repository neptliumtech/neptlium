-- Synthetic disposable regression only: no actual Alchemy call, receipt or signature.
-- Historical snapshot must fail the TEST empty-array assertion; forward candidate must pass.
begin;
insert into public.deposit_routes(id,funding_intent_id,treasury_destination_id,environment,asset,network,deposit_address,status)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3','live','USDC','BASE','0x'||repeat('12',20),'active');
insert into public.provider_webhook_inbox(provider,environment,provider_event_id,payload,payload_digest,signature_verified_at)
select 'alchemy',env::public.provider_environment,event_id,
  jsonb_build_object('id',event_id,'type','ADDRESS_ACTIVITY','createdAt','2026-12-20T00:00:00Z',
    'event',jsonb_build_object('network',network,'activity',jsonb_build_array(jsonb_build_object(
      'hash','0x'||repeat('ab',32),'log',jsonb_build_object(
        'transactionHash','0x'||repeat('ab',32),'address','0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
        'blockHash','0x'||repeat('cd',32),'blockNumber','0x123','logIndex','0x1','removed',false,
        'topics',jsonb_build_array('0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
          '0x'||repeat('0',24)||repeat('34',20),'0x'||repeat('0',24)||repeat('12',20)),
        'data','0x'||lpad('f4240',64,'0')))))),
  'synthetic-digest-'||event_id,clock_timestamp()
from (values ('test','fixture_alchemy_test_empty','BASE_MAINNET'),
             ('test','fixture_alchemy_test_nonempty','BASE_MAINNET'),
             ('live','fixture_alchemy_live_empty','BASE_MAINNET'),
             ('live','fixture_alchemy_live_observed','BASE_MAINNET'),
             ('live','fixture_alchemy_live_wrong_network','BASE_SEPOLIA')) v(env,event_id,network);
create temporary table before_alchemy_inbox as
  select provider,environment,provider_event_id,payload,payload_digest,signature_verified_at
  from public.provider_webhook_inbox where provider='alchemy';
set local role service_role;
do $regression$
declare
  item record; claim jsonb; result jsonb; disposition jsonb;
  empty_disposition jsonb := '{"action":"evidence_recorded","reason":"receipt_validated_noncanonical_observations","observations":[]}';
  sample_observation jsonb := jsonb_build_object(
    'canonical',false,'source','ALCHEMY','environment','LIVE','network','BASE','chainId',8453,'asset','USDC',
    'receiptStatus','SUCCESS','state','observed','transferType','ERC20','tokenDecimals',6,
    'transactionHash','0x'||repeat('ab',32),'txHash','0x'||repeat('ab',32),
    'blockHash','0x'||repeat('cd',32),'blockNumber','0x123','sender','0x'||repeat('34',20),
    'recipient','0x'||repeat('12',20),'address','0x'||repeat('12',20),'rawAtomicAmount','1000000','amountAtomic','1000000',
    'logIndex',1,'confirmations',2,'observedAt','2026-12-20T00:00:00Z','finalityState','CONFIRMING',
    'tokenContract','0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
    'depositRouteId','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','fundingIntentId','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
    'treasuryDestinationId','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3');
begin
  for item in select * from (values ('fixture_alchemy_test_empty',true),('fixture_alchemy_test_nonempty',false)) v(event_id,is_empty) loop
    claim := public.claim_provider_webhook_v2('alchemy','test',item.event_id);
    if claim->>'acquired' is distinct from 'true' or claim->>'token' is null then
      raise exception 'missing TEST Alchemy lease'; end if;
    disposition := case when item.is_empty then empty_disposition else
      jsonb_set(empty_disposition,'{observations}',jsonb_build_array(sample_observation)) end;
    -- Even a correctly shaped signed-inbox fixture and a valid lease cannot use a TEST event on the LIVE-only branch.
    begin
      perform public.finish_provider_webhook_v2('alchemy','test',item.event_id,(claim->>'token')::uuid,disposition);
      raise exception 'Alchemy TEST disposition was accepted';
    exception when raise_exception then
      if sqlerrm <> 'invalid Alchemy environment' then raise; end if;
    end;
    if not exists(select 1 from public.provider_webhook_inbox where provider='alchemy' and environment='test'
      and provider_event_id=item.event_id and processing_state='processing' and processed_at is null
      and lease_token=(claim->>'token')::uuid and attempts=1 and disposition_action is null and disposition_reason is null) then
      raise exception 'denied TEST Alchemy disposition changed the inbox fence'; end if;
  end loop;

  claim := public.claim_provider_webhook_v2('alchemy','live','fixture_alchemy_live_empty');
  begin
    perform public.finish_provider_webhook_v2('alchemy','live','fixture_alchemy_live_empty',gen_random_uuid(),empty_disposition);
    raise exception 'wrong Alchemy lease was accepted';
  exception when raise_exception then if sqlerrm <> 'webhook fence lost' then raise; end if; end;
  result := public.finish_provider_webhook_v2('alchemy','live','fixture_alchemy_live_empty',(claim->>'token')::uuid,empty_disposition);
  if result->>'state' is distinct from 'processed' then raise exception 'LIVE no-match did not complete'; end if;
  claim := public.claim_provider_webhook_v2('alchemy','live','fixture_alchemy_live_empty');
  if claim->>'acquired' is distinct from 'false' or claim->>'state' is distinct from 'processed' then
    raise exception 'LIVE no-match replay acquired another lease'; end if;

  claim := public.claim_provider_webhook_v2('alchemy','live','fixture_alchemy_live_wrong_network');
  begin
    perform public.finish_provider_webhook_v2('alchemy','live','fixture_alchemy_live_wrong_network',(claim->>'token')::uuid,empty_disposition);
    raise exception 'wrong Alchemy network was accepted';
  exception when raise_exception then if sqlerrm <> 'invalid Alchemy payload' then raise; end if; end;

  -- Positive control for the existing observation write path, not proof of a real receipt/log.
  claim := public.claim_provider_webhook_v2('alchemy','live','fixture_alchemy_live_observed');
  disposition := jsonb_set(empty_disposition,'{observations}',jsonb_build_array(sample_observation));
  result := public.finish_provider_webhook_v2('alchemy','live','fixture_alchemy_live_observed',(claim->>'token')::uuid,disposition);
  if result->>'state' is distinct from 'processed' then raise exception 'LIVE observation control did not complete'; end if;
  claim := public.claim_provider_webhook_v2('alchemy','live','fixture_alchemy_live_observed');
  if claim->>'acquired' is distinct from 'false' or claim->>'state' is distinct from 'processed' then
    raise exception 'LIVE observation replay acquired another lease'; end if;
end $regression$;
reset role;
do $assert$
begin
  if not exists(select 1 from public.provider_webhook_inbox where provider='alchemy' and environment='live'
    and provider_event_id='fixture_alchemy_live_empty' and processing_state='processed'
    and disposition_action='evidence_recorded' and disposition_reason='alchemy_live_no_matching_observations'
    and lease_token is null and attempts=1) then raise exception 'LIVE empty disposition did not distinguish no match'; end if;
  if not exists(select 1 from public.provider_webhook_inbox i join public.provider_observation_evidence_v2 o on o.inbox_id=i.id
    where i.provider_event_id='fixture_alchemy_live_observed' and i.environment='live' and i.processing_state='processed'
    and i.disposition_reason='receipt_validated_noncanonical_observations' and o.environment='live'
    and o.tx_hash=('0x'||repeat('ab',32)) and o.log_index=1 and o.evidence->'canonical'='false'::jsonb) then
    raise exception 'LIVE observation evidence control missing'; end if;
  if (select count(*) from public.provider_observation_evidence_v2) <> 1 then
    raise exception 'Alchemy evidence count changed'; end if;
  if exists(select 1 from public.provider_webhook_inbox i join public.provider_observation_evidence_v2 o on o.inbox_id=i.id
    where i.provider_event_id<>'fixture_alchemy_live_observed') then raise exception 'denied or empty event produced observation evidence'; end if;
  if exists(select provider,environment,provider_event_id,payload,payload_digest,signature_verified_at
    from public.provider_webhook_inbox where provider='alchemy' except select * from before_alchemy_inbox) then
    raise exception 'Alchemy inbox payload or provenance changed'; end if;
  if (select count(*) from public.provider_webhook_inbox where provider='alchemy') <> (select count(*) from before_alchemy_inbox)
    then raise exception 'Alchemy inbox inventory changed'; end if;
  if exists(select 1 from public.ledger_journals) or exists(select 1 from public.ledger_postings)
    or exists(select 1 from public.subscriptions) or exists(select 1 from public.stripe_subscription_bindings) then
    raise exception 'Alchemy event unexpectedly produced canonical records'; end if;
end $assert$;
rollback;
