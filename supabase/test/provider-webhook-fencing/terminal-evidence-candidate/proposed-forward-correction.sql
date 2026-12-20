-- OWNER-APPROVED DISPOSITION, LOCAL SOURCE CANDIDATE ONLY. Not a versioned
-- Supabase migration or approval of hosted execution. Generate a unique forward
-- version with the Supabase migration tooling after independent review.
-- Never edit 20261206120000.
--
-- Bind replacement to the exact recovered body and existing privilege contract;
-- reject an absent, divergent, or differently owned routine rather than overwrite
-- an intervening correction. CREATE OR REPLACE retains its object identity.
do $precondition$
declare
  target oid := to_regprocedure('public.finish_provider_webhook_v2(text,public.provider_environment,text,uuid,jsonb)')::oid;
  actual_digest text;
  owner_name name;
  is_definer boolean;
  settings text[];
begin
  if target is null then raise exception 'missing expected historical webhook finalizer'; end if;
  select encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'), pg_get_userbyid(p.proowner),
         p.prosecdef,p.proconfig
  into strict actual_digest,owner_name,is_definer,settings
  from pg_proc p where p.oid=target;
  if actual_digest is distinct from 'd91335f93f5638ee9eb694c67625c104613917f78352864ce4842dbe9cb3dabf'
     or owner_name is distinct from 'postgres'::name or not is_definer
     or not coalesce('search_path=public, pg_temp'=any(settings),false)
     or has_function_privilege('anon',target,'EXECUTE')
     or has_function_privilege('authenticated',target,'EXECUTE')
     or not has_function_privilege('service_role',target,'EXECUTE') then
    raise exception 'unexpected historical finalizer definition or authority';
  end if;
end $precondition$;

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
  reason_value text := p_disposition->>'reason';
  event_type text;
  expected_ignore_reason text;
  remaining_amount numeric;
  signed_amount_hex text;
  digit_index integer;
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
    -- Terminal evidence-only disposition for TEST membership commands. This
    -- occurs only after the fence, exact provider scope, payload type and
    -- command identity checks. Do not read canonical bindings or subscriptions:
    -- the signed test event is evidence, not authorization of an entitlement.
    if p_environment='test'::public.provider_environment then
      if e.signature_verified_at is null or status_value is null or status_value not in
        ('active','canceled','past_due','trialing','incomplete','incomplete_expired','unpaid','paused') then
        raise exception 'invalid TEST membership evidence';
      end if;
      update public.provider_webhook_inbox set processing_state='processed', processed_at=clock_timestamp(),
        lease_token=null, lease_expires_at=null, next_attempt_at=null, last_error_code=null,
        disposition_action='evidence_recorded', disposition_reason='stripe_test_membership_evidence_only'
        where id=e.id;
      return jsonb_build_object('state','processed');
    end if;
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
  elsif p_provider='stripe' and action_value='ignored' then
    -- A valid lease is not permission to discard an actionable signed event.
    -- Recompute the allowed ignore reason from the immutable inbox payload,
    -- matching stripeIngressDisposition's supported classifications. Malformed
    -- membership-bearing checkout/update payloads fail closed instead of being
    -- silently acknowledged as nonactionable.
    if e.signature_verified_at is null
       or jsonb_typeof(e.payload->'id') is distinct from 'string'
       or e.payload->>'id' is distinct from e.provider_event_id
       or e.provider_event_id !~ '^evt_[A-Za-z0-9_]{1,196}$'
       or e.payload->'livemode' is distinct from to_jsonb(p_environment='live')
       or jsonb_typeof(e.payload->'created') is distinct from 'number'
       or coalesce(e.payload->>'created','') !~ '^[0-9]{1,16}$'
       or jsonb_typeof(e.payload->'type') is distinct from 'string'
       or char_length(e.payload->>'type') not between 1 and 200 then
      raise exception 'invalid Stripe ignore evidence';
    end if;
    if (e.payload->>'created')::numeric > 9007199254740991 then
      raise exception 'invalid Stripe ignore evidence';
    end if;
    event_type := e.payload->>'type';
    event_object := e.payload#>'{data,object}';
    if event_type='checkout.session.completed' then
      if jsonb_typeof(event_object) is distinct from 'object'
         or jsonb_typeof(event_object->'mode') is distinct from 'string' then
        raise exception 'invalid Stripe ignore evidence';
      end if;
      if event_object->>'mode' in ('payment','setup') then
        expected_ignore_reason := 'stripe_capital_funding_not_enabled';
      elsif event_object->>'mode'='subscription' then
        if event_object->>'payment_status' in ('unpaid','no_payment_required') then
          expected_ignore_reason := 'checkout_payment_unconfirmed';
        elsif event_object->>'payment_status' is distinct from 'paid' then
          raise exception 'invalid Stripe ignore evidence';
        end if;
      else
        raise exception 'invalid Stripe ignore evidence';
      end if;
    elsif event_type='invoice.paid' then
      expected_ignore_reason := 'invoice_requires_subscription_sync';
    elsif event_type='customer.subscription.updated' then
      if jsonb_typeof(event_object) is distinct from 'object'
         or jsonb_typeof(event_object->'status') is distinct from 'string'
         or nullif(btrim(event_object->>'status'),'') is null then
        raise exception 'invalid Stripe ignore evidence';
      end if;
      if event_object->>'status' not in
        ('active','canceled','past_due','trialing','incomplete','incomplete_expired','unpaid','paused') then
        expected_ignore_reason := 'unsupported_subscription_state';
      end if;
    elsif event_type<>'customer.subscription.deleted' then
      expected_ignore_reason := 'unsupported_event_type';
    end if;
    if expected_ignore_reason is null or reason_value is distinct from expected_ignore_reason
       or p_disposition ? 'command' then
      raise exception 'Stripe ignore classification mismatch';
    end if;
  elsif p_provider='stripe_v2' then
    if p_disposition->>'reason' is distinct from 'stripe_thin_event_evidence_only'
       or e.payload->>'object' is distinct from 'v2.core.event'
       or e.payload->>'id' is distinct from e.provider_event_id
       or e.payload->>'livemode' is distinct from (p_environment='live')::text
       or coalesce(e.payload->>'type','') = '' then raise exception 'invalid Stripe thin event evidence'; end if;
  elsif p_provider='alchemy' then
    -- Environment is a property of the disposition, including zero observations.
    if p_environment is distinct from 'live'::public.provider_environment then
      raise exception 'invalid Alchemy environment'; end if;
    if e.payload->>'id' is distinct from p_provider_event_id or e.payload->>'type' is distinct from 'ADDRESS_ACTIVITY'
       or e.payload#>>'{event,network}' is distinct from 'BASE_MAINNET'
       or jsonb_typeof(e.payload#>'{event,activity}') is distinct from 'array' then raise exception 'invalid Alchemy payload'; end if;
    if action_value <> 'evidence_recorded' or jsonb_typeof(p_disposition->'observations') is distinct from 'array'
       or jsonb_array_length(p_disposition->'observations') > 100 then raise exception 'invalid observations'; end if;
    if jsonb_array_length(p_disposition->'observations')=0 then
      reason_value := 'alchemy_live_no_matching_observations';
    end if;
    for observed in select value from jsonb_array_elements(p_disposition->'observations') loop
      if observed->'canonical' is distinct from 'false'::jsonb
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
      -- Bind each normalized observation to one exact signed ADDRESS_ACTIVITY
      -- token log, not merely a transaction hash. The RPC consumer still owns
      -- successful receipt/block verification; the database cannot infer it
      -- from a caller-supplied status. Convert decimal uint256 exactly with
      -- integer numeric division; no float or 64-bit amount conversion.
      remaining_amount := (observed->>'rawAtomicAmount')::numeric;
      signed_amount_hex := '';
      for digit_index in 1..64 loop
        signed_amount_hex := to_hex(mod(remaining_amount,16)::integer)||signed_amount_hex;
        remaining_amount := div(remaining_amount,16);
      end loop;
      if remaining_amount <> 0 then raise exception 'observation signed log mismatch'; end if;
      if not exists (
        select 1 from jsonb_array_elements(e.payload#>'{event,activity}') a(activity)
        where lower(activity->>'hash')=observed->>'transactionHash'
          and jsonb_typeof(activity->'log')='object'
          and lower(activity#>>'{log,transactionHash}')=observed->>'transactionHash'
          and lower(activity#>>'{log,address}')=observed->>'tokenContract'
          and lower(activity#>>'{log,blockHash}')=observed->>'blockHash'
          and lower(activity#>>'{log,blockNumber}') ~ '^0x[0-9a-f]+$'
          and regexp_replace(lower(activity#>>'{log,blockNumber}'),'^0x0*','') =
              regexp_replace(lower(observed->>'blockNumber'),'^0x0*','')
          and lower(activity#>>'{log,logIndex}') ~ '^0x[0-9a-f]+$'
          and regexp_replace(lower(activity#>>'{log,logIndex}'),'^0x0*','') =
              regexp_replace('0x'||to_hex((observed->>'logIndex')::integer),'^0x0*','')
          and activity#>'{log,removed}'='false'::jsonb
          and (case when jsonb_typeof(activity#>'{log,topics}')='array'
              then jsonb_array_length(activity#>'{log,topics}')=3 else false end)
          and lower(activity#>>'{log,topics,0}')='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
          and lower(activity#>>'{log,topics,1}')=('0x'||repeat('0',24)||substr(observed->>'sender',3))
          and lower(activity#>>'{log,topics,2}')=('0x'||repeat('0',24)||substr(observed->>'recipient',3))
          and lower(activity#>>'{log,data}')=('0x'||signed_amount_hex)
      ) then raise exception 'observation signed log mismatch'; end if;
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
    disposition_action=action_value, disposition_reason=reason_value where id=e.id;
  return jsonb_build_object('state','processed');
end $$;

-- Verify that the replacement continues to have the intended effective grant,
-- owner, definer, and search-path behavior. Do not grant wider access here.
do $postcondition$
declare
  target oid := to_regprocedure('public.finish_provider_webhook_v2(text,public.provider_environment,text,uuid,jsonb)')::oid;
begin
  if target is null or not exists(
    select 1 from pg_proc p where p.oid=target and p.prosecdef
      and pg_get_userbyid(p.proowner)='postgres'
      and 'search_path=public, pg_temp'=any(p.proconfig))
     or has_function_privilege('anon',target,'EXECUTE')
     or has_function_privilege('authenticated',target,'EXECUTE')
     or not has_function_privilege('service_role',target,'EXECUTE') then
    raise exception 'webhook finalizer authority changed unexpectedly';
  end if;
end $postcondition$;
