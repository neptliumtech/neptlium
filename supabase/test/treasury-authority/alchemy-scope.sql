-- Synthetic inbox records only. Run in the disposable replay, never against hosted projects.
begin;
do $scope$
declare
  env public.provider_environment;
  event_id text;
  token uuid;
  original public.provider_webhook_inbox%rowtype;
  current_row public.provider_webhook_inbox%rowtype;
  disposition jsonb := '{"action":"evidence_recorded","observations":[]}';
begin
  foreach env in array array['test','live']::public.provider_environment[] loop
    event_id := 'scope-test-' || gen_random_uuid()::text;
    insert into public.provider_webhook_inbox
      (provider, environment, provider_event_id, payload_digest, payload, signature_verified_at)
    values ('alchemy',env,event_id,repeat('a',64),
      jsonb_build_object('id',event_id,'type','ADDRESS_ACTIVITY','event',
        jsonb_build_object('network','BASE_MAINNET','activity',jsonb_build_array(
          jsonb_build_object('hash','0x'||repeat('1',64))))),clock_timestamp());
    set local role service_role;
    token := (public.claim_provider_webhook_v2('alchemy',env,event_id)->>'token')::uuid;
    if token is null then raise exception 'Fixture claim failed'; end if;
    reset role;
    select * into strict original from public.provider_webhook_inbox where provider_event_id=event_id;
    set local role service_role;
    begin
      perform public.finish_provider_webhook_v2('alchemy',env,event_id,token,disposition);
      if env='test' then raise exception 'TEST completion unexpectedly succeeded'; end if;
    exception when raise_exception then
      if env <> 'test' or sqlerrm <> 'Alchemy completion requires live scope' then raise; end if;
    end;
    reset role;
    select * into strict current_row from public.provider_webhook_inbox where id=original.id;
    if env='test' and to_jsonb(current_row) is distinct from to_jsonb(original) then
      raise exception 'TEST inbox changed';
    end if;
    if env='live' and (current_row.processing_state is distinct from 'processed'
        or current_row.lease_token is not null or current_row.processed_at is null) then
      raise exception 'Unrelated live transfer failed to complete';
    end if;
    if exists (select from public.provider_observation_evidence_v2 where inbox_id=original.id) then
      raise exception 'Empty result created evidence';
    end if;
  end loop;
  raise notice 'PASS: TEST unchanged, unrelated live event processed, no observation rows';
end
$scope$;
rollback;
