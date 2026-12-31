-- Forward-only correction. Keep the existing signature, grants, fence and Stripe paths.
-- Reject unexpected predecessor code rather than overwriting a different implementation.
do $predecessor$
begin
  if not exists (
    select from pg_catalog.pg_proc
    where oid = 'public.finish_provider_webhook_v2(text,public.provider_environment,text,uuid,jsonb)'::regprocedure
      and proowner = 'postgres'::regrole and prosecdef
      and encode(sha256(convert_to(prosrc, 'UTF8')), 'hex') = 'd91335f93f5638ee9eb694c67625c104613917f78352864ce4842dbe9cb3dabf'
  ) then
    raise exception 'Unexpected webhook completion predecessor';
  end if;
end
$predecessor$;

create or replace function public.finish_provider_webhook_v2(p_provider text,
  p_environment public.provider_environment, p_provider_event_id text, p_token uuid, p_disposition jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  e public.provider_webhook_inbox%rowtype;
  b public.stripe_subscription_bindings%rowtype;
  s public.subscriptions%rowtype;
  c jsonb := p_disposition->'command';
  observed jsonb;
  previous jsonb;
  status_value text;
  event_object jsonb;
  event_customer text;
  event_subscription text;
  event_user text;
  action_value text := p_disposition->>'action';
begin
  select * into strict e from public.provider_webhook_inbox
    where provider=p_provider and environment=p_environment and provider_event_id=p_provider_event_id for update;
  if p_token is null or e.lease_token is distinct from p_token or e.processing_state <> 'processing'
     or e.lease_expires_at is null or e.lease_expires_at <= clock_timestamp() then raise exception 'webhook fence lost'; end if;
  if action_value is null or action_value not in ('subscription_update','ignored','evidence_recorded') then
    raise exception 'invalid disposition';
  end if;
  -- Snapshot Stripe events own subscription state; thin events and Alchemy are evidence only.
  if (p_provider='stripe' and action_value='evidence_recorded')
     or (p_provider in ('stripe_v2','alchemy') and action_value <> 'evidence_recorded') then
    raise exception 'invalid disposition for provider';
  end if;
  if action_value='subscription_update' then
    if p_provider <> 'stripe' or c is null or c->>'environment' is distinct from p_environment::text
       or c->>'eventId' is distinct from e.provider_event_id or e.payload->>'id' is distinct from e.provider_event_id
       or e.payload->>'livemode' is distinct from (p_environment='live')::text
       or c->>'eventCreated' is distinct from e.payload->>'created'
       or coalesce(c->>'eventCreated','') !~ '^[0-9]{1,16}$' then raise exception 'invalid subscription scope'; end if;
    event_object := e.payload#>'{data,object}';
    if jsonb_typeof(event_object) is distinct from 'object' then raise exception 'invalid Stripe payload object'; end if;
    event_customer := case jsonb_typeof(event_object->'customer')
      when 'string' then event_object->>'customer' when 'object' then event_object#>>'{customer,id}' else null end;
    event_subscription := case when c->>'kind'='activate_checkout' then
      case jsonb_typeof(event_object->'subscription') when 'string' then event_object->>'subscription'
        when 'object' then event_object#>>'{subscription,id}' else null end
      else event_object->>'id' end;
    event_user := event_object#>>'{metadata,user_id}';
    if event_customer is null or event_subscription is null
       or c->>'customerId' is distinct from event_customer or c->>'subscriptionId' is distinct from event_subscription
       or (c ? 'userId' and c->>'userId' is distinct from event_user) then raise exception 'Stripe payload binding mismatch'; end if;
    if c->>'kind'='activate_checkout' then
      if e.payload->>'type' is distinct from 'checkout.session.completed'
         or event_object->>'mode' is distinct from 'subscription'
         or event_object->>'payment_status' is distinct from 'paid'
         or nullif(event_user,'') is null then raise exception 'checkout payload is not paid subscription evidence'; end if;
      status_value := 'active';
    elsif c->>'kind'='sync_subscription' then
      if e.payload->>'type' is null or e.payload->>'type' not in ('customer.subscription.updated','customer.subscription.deleted') then
        raise exception 'invalid subscription payload type'; end if;
      status_value := case when e.payload->>'type'='customer.subscription.deleted' then 'canceled' else event_object->>'status' end;
      if c->>'status' is distinct from status_value then raise exception 'Stripe payload status mismatch'; end if;
    else raise exception 'unsupported subscription payload command'; end if;
    select * into strict b from public.stripe_subscription_bindings
      where environment=p_environment and customer_id=c->>'customerId' and subscription_id=c->>'subscriptionId';
    select * into strict s from public.subscriptions where id=b.subscription_row_id for update;
    if s.stripe_customer_id is distinct from b.customer_id or s.stripe_subscription_id is distinct from b.subscription_id
       or (c ? 'userId' and c->>'userId' is distinct from s.user_id::text)
       or (c->>'kind'='activate_checkout' and event_user is distinct from s.user_id::text) then raise exception 'subscription binding mismatch'; end if;
    -- Equal timestamps across different events are ambiguous, never resolved by arbitrary event-ID order.
    if s.stripe_last_event_created = (c->>'eventCreated')::bigint and s.stripe_last_event_id is distinct from e.provider_event_id then
      raise exception 'ambiguous subscription event order; reconcile current provider state';
    end if;
    if s.stripe_last_event_created is null or s.stripe_last_event_created < (c->>'eventCreated')::bigint then
      if status_value is null or status_value not in ('active','canceled','past_due','trialing','incomplete','incomplete_expired','unpaid','paused') then
        raise exception 'unsupported subscription status';
      end if;
      update public.subscriptions set stripe_provider_status=status_value,
        status=(case when status_value in ('unpaid','paused','incomplete_expired') then 'canceled' else status_value end)::public.subscription_status,
        plan=(case when status_value in ('canceled','incomplete_expired','unpaid','paused') then 'free' else b.plan end)::public.subscription_plan,
        stripe_last_event_created=(c->>'eventCreated')::bigint, stripe_last_event_id=e.provider_event_id,
        updated_at=clock_timestamp() where id=s.id;
    end if;
  elsif p_provider='stripe_v2' then
    if p_disposition->>'reason' is distinct from 'stripe_thin_event_evidence_only'
       or e.payload->>'object' is distinct from 'v2.core.event'
       or e.payload->>'id' is distinct from e.provider_event_id
       or e.payload->>'livemode' is distinct from (p_environment='live')::text
       or coalesce(e.payload->>'type','') = '' then raise exception 'invalid Stripe thin event evidence'; end if;
  elsif p_provider='alchemy' then
    -- Validate the inbox scope even when the provider reports no attributable transfers.
    if p_environment is distinct from 'live'::public.provider_environment then
      raise exception 'Alchemy completion requires live scope';
    end if;
    if e.payload->>'id' is distinct from p_provider_event_id or e.payload->>'type' is distinct from 'ADDRESS_ACTIVITY'
       or e.payload#>>'{event,network}' is distinct from 'BASE_MAINNET'
       or jsonb_typeof(e.payload#>'{event,activity}') is distinct from 'array' then raise exception 'invalid Alchemy payload'; end if;
    if action_value <> 'evidence_recorded' or jsonb_typeof(p_disposition->'observations') is distinct from 'array'
       or jsonb_array_length(p_disposition->'observations') > 100 then raise exception 'invalid observations'; end if;
    for observed in select value from jsonb_array_elements(p_disposition->'observations') loop
      if p_environment <> 'live' or observed->'canonical' is distinct from 'false'::jsonb
         or observed->>'source' is distinct from 'ALCHEMY' or observed->>'environment' is distinct from 'LIVE' or observed->>'network' is distinct from 'BASE'
         or observed->>'chainId' is distinct from '8453' or observed->>'asset' is distinct from 'USDC'
         or observed->>'receiptStatus' is distinct from 'SUCCESS'
         or observed->>'state' is distinct from 'observed' or observed->>'transferType' is distinct from 'ERC20'
         or observed->'tokenDecimals' is distinct from '6'::jsonb
         or coalesce(observed->>'transactionHash','') !~ '^0x[0-9a-f]{64}$'
         or observed->>'txHash' is distinct from observed->>'transactionHash'
         or coalesce(observed->>'blockHash','') !~ '^0x[0-9a-f]{64}$'
         or coalesce(observed->>'blockNumber','') !~ '^0x[0-9a-fA-F]+$'
         or coalesce(observed->>'sender','') !~ '^0x[0-9a-f]{40}$'
         or coalesce(observed->>'recipient','') !~ '^0x[0-9a-f]{40}$'
         or observed->>'address' is distinct from observed->>'recipient'
         or jsonb_typeof(observed->'rawAtomicAmount') is distinct from 'string'
         or jsonb_typeof(observed->'amountAtomic') is distinct from 'string'
         or coalesce(observed->>'rawAtomicAmount','') !~ '^[1-9][0-9]{0,77}$'
         or observed->>'amountAtomic' is distinct from observed->>'rawAtomicAmount'
         or jsonb_typeof(observed->'logIndex') is distinct from 'number'
         or coalesce(observed->>'logIndex','') !~ '^[0-9]{1,9}$'
         or jsonb_typeof(observed->'confirmations') is distinct from 'number'
         or coalesce(observed->>'confirmations','') !~ '^[0-9]{1,15}$'
         or coalesce(observed->>'observedAt','') = ''
         or observed->>'observedAt' is distinct from e.payload->>'createdAt'
         or observed->>'finalityState' is null or observed->>'finalityState' not in ('UNCONFIRMED','CONFIRMING')
         or not exists(select 1 from jsonb_array_elements(e.payload#>'{event,activity}') activity
           where lower(activity->>'hash')=observed->>'transactionHash')
         or observed->>'tokenContract' is distinct from '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913'
         or not exists (select 1 from public.deposit_routes r where r.id::text=observed->>'depositRouteId'
           and r.funding_intent_id::text=observed->>'fundingIntentId' and r.treasury_destination_id::text=observed->>'treasuryDestinationId'
           and lower(r.deposit_address)=observed->>'recipient' and r.environment=p_environment and r.asset='USDC' and r.network='BASE' and r.status='active')
         then raise exception 'observation binding mismatch'; end if;
      if not isfinite((observed->>'observedAt')::timestamptz) then raise exception 'invalid observation timestamp'; end if;
      select evidence into previous from public.provider_observation_evidence_v2
        where inbox_id=e.id and tx_hash=observed->>'transactionHash' and log_index=(observed->>'logIndex')::integer;
      if found and previous is distinct from observed then raise exception 'observation conflict'; end if;
      insert into public.provider_observation_evidence_v2(inbox_id,environment,tx_hash,log_index,evidence)
        values(e.id,p_environment,observed->>'transactionHash',(observed->>'logIndex')::integer,observed)
        on conflict(inbox_id,tx_hash,log_index) do nothing;
    end loop;
  end if;
  update public.provider_webhook_inbox set processing_state='processed', processed_at=clock_timestamp(),
    lease_token=null, lease_expires_at=null, next_attempt_at=null, last_error_code=null,
    disposition_action=action_value, disposition_reason=p_disposition->>'reason' where id=e.id;
  return jsonb_build_object('state','processed');
end $$;
