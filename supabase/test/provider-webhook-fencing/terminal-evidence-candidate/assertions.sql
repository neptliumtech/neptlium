-- Owner-approved terminal evidence-only regression; expected RED on historical SQL.
-- Run only in the fresh disposable local PostgreSQL 17 fixture. Synthetic data;
-- no actual Stripe event, signature, API call, or provider account.
\set ON_ERROR_STOP on
begin;

-- The recovered schema has one canonical subscription row per user; the
-- environment lives on the binding, not on subscriptions. Two distinct rows
-- reflect normal canonical membership with respective TEST and LIVE bindings.
-- This is not a claim that two bindings can coexist on one subscription row.
insert into auth.users(id) values
  ('55555555-5555-4555-8555-555555555551'),
  ('55555555-5555-4555-8555-555555555552');
insert into public.subscriptions(user_id,plan,status,stripe_customer_id,stripe_subscription_id,updated_at)
values
  ('55555555-5555-4555-8555-555555555551','free','active','cus_fixture_live','sub_fixture_live','2026-12-20T00:00:00Z'),
  ('55555555-5555-4555-8555-555555555552','free','active','cus_fixture_test','sub_fixture_test','2026-12-20T00:00:00Z');
insert into public.stripe_subscription_bindings(subscription_row_id,environment,customer_id,subscription_id,plan)
select id,
  case when stripe_customer_id='cus_fixture_live' then 'live' else 'test' end::public.provider_environment,
  stripe_customer_id,stripe_subscription_id,'premium'
from public.subscriptions
where user_id in ('55555555-5555-4555-8555-555555555551','55555555-5555-4555-8555-555555555552');

-- Match the existing #225 and #285 paid-checkout fixture shape. Only the
-- environment and distinct synthetic identities differ. The verified inbox
-- state is seeded by the fixture owner (not claimed to verify a signature).
insert into public.provider_webhook_inbox(provider,environment,provider_event_id,payload,payload_digest,signature_verified_at)
select 'stripe', b.environment, 'evt_fixture_' || b.environment::text,
  jsonb_build_object('id','evt_fixture_' || b.environment::text,'created',12345,
    'livemode',b.environment='live','type','checkout.session.completed',
    'data',jsonb_build_object('object',jsonb_build_object('mode','subscription',
      'payment_status','paid','customer',b.customer_id,'subscription',b.subscription_id,
      'metadata',jsonb_build_object('user_id',s.user_id::text,'plan','premium')))),
  'synthetic-digest-' || b.environment::text,clock_timestamp()
from public.stripe_subscription_bindings b join public.subscriptions s on s.id=b.subscription_row_id
where s.user_id in ('55555555-5555-4555-8555-555555555551','55555555-5555-4555-8555-555555555552');

-- Add supported update, cancellation and unbound TEST fixtures.
insert into public.provider_webhook_inbox(provider,environment,provider_event_id,payload,payload_digest,signature_verified_at)
select 'stripe','test',event_id,jsonb_build_object('id',event_id,'created',created,'livemode',false,'type',event_type,
  'data',jsonb_build_object('object',jsonb_build_object('id','sub_fixture_test','customer','cus_fixture_test','status',provider_status))),
  'synthetic-digest-'||event_id,clock_timestamp()
from (values ('evt_fixture_sync',12346,'customer.subscription.updated','past_due'),
             ('evt_fixture_delete',12347,'customer.subscription.deleted','canceled')) v(event_id,created,event_type,provider_status);
insert into public.provider_webhook_inbox(provider,environment,provider_event_id,payload,payload_digest,signature_verified_at)
select 'stripe','test','evt_fixture_unbound',jsonb_build_object('id','evt_fixture_unbound','created',12348,'livemode',false,
  'type','customer.subscription.updated','data',jsonb_build_object('object',jsonb_build_object('id','sub_unbound_test','customer','cus_unbound_test','status','active'))),
  'synthetic-digest-unbound',clock_timestamp();
-- Snapshot entire TEST canonical authority before processing. No binding or
-- subscription row is required for an evidence-only unbound TEST event.
create temporary table before_test_membership as select to_jsonb(s) as snapshot from public.subscriptions s
where s.user_id='55555555-5555-4555-8555-555555555552';
create temporary table before_bindings as select to_jsonb(b) as snapshot from public.stripe_subscription_bindings b;
create temporary table before_test_inbox as select provider_event_id,payload,payload_digest,signature_verified_at from public.provider_webhook_inbox
where provider='stripe' and environment='test';
set local role service_role;
do $regression$
declare
  item record; claim jsonb; result jsonb; command jsonb; disposition jsonb;
begin
  for item in select * from (values
    ('live','evt_fixture_live','activate_checkout','cus_fixture_live','sub_fixture_live','active',12345,'55555555-5555-4555-8555-555555555551'),
    ('test','evt_fixture_test','activate_checkout','cus_fixture_test','sub_fixture_test','active',12345,'55555555-5555-4555-8555-555555555552'),
    ('test','evt_fixture_sync','sync_subscription','cus_fixture_test','sub_fixture_test','past_due',12346,null),
    ('test','evt_fixture_delete','sync_subscription','cus_fixture_test','sub_fixture_test','canceled',12347,null),
    ('test','evt_fixture_unbound','sync_subscription','cus_unbound_test','sub_unbound_test','active',12348,null)
  ) as v(env,event_id,kind,customer_id,sub_id,provider_status,created,uid) loop
    claim := public.claim_provider_webhook_v2('stripe',item.env::public.provider_environment,item.event_id);
    if claim->>'acquired' is distinct from 'true' or claim->>'token' is null then raise exception 'no lease: %',item.event_id; end if;
    command := jsonb_build_object('kind',item.kind,'customerId',item.customer_id,'subscriptionId',item.sub_id,
       'environment',item.env,'eventId',item.event_id,'eventCreated',item.created);
    if item.kind='activate_checkout' then command := command || jsonb_build_object('userId',item.uid,'plan','premium');
    else command := command || jsonb_build_object('status',item.provider_status); end if;
    disposition := jsonb_build_object('action','subscription_update','reason','supported_subscription_event','command',command);
    if item.env='test' then
      -- Even a valid inbox lease cannot authorize a mismatched provider command,
      -- nor can the caller bypass validation by requesting evidence_recorded.
      begin
        perform public.finish_provider_webhook_v2('stripe','test',item.event_id,(claim->>'token')::uuid,
          jsonb_set(disposition,'{command,environment}','"live"'::jsonb));
        raise exception 'mismatched environment accepted';
      exception when raise_exception then if sqlerrm <> 'invalid subscription scope' then raise; end if; end;
      begin
        perform public.finish_provider_webhook_v2('stripe','test',item.event_id,(claim->>'token')::uuid,
          '{"action":"evidence_recorded","reason":"stripe_test_membership_evidence_only"}');
        raise exception 'direct evidence bypass accepted';
      exception when raise_exception then if sqlerrm <> 'invalid disposition for provider' then raise; end if; end;
      begin
        perform public.finish_provider_webhook_v2('stripe','test',item.event_id,gen_random_uuid(),disposition);
        raise exception 'wrong lease accepted';
      exception when raise_exception then if sqlerrm <> 'webhook fence lost' then raise; end if; end;
    end if;
    result := public.finish_provider_webhook_v2('stripe',item.env::public.provider_environment,item.event_id,(claim->>'token')::uuid,disposition);
    if result->>'state' is distinct from 'processed' then raise exception 'unexpected completion: %',item.event_id; end if;
    if item.env='test' and not exists (select 1 from public.provider_webhook_inbox
      where provider='stripe' and environment='test' and provider_event_id=item.event_id
        and disposition_action='evidence_recorded' and disposition_reason='stripe_test_membership_evidence_only') then
      raise exception 'TEST membership evidence was not terminal evidence-only';
    end if;
    claim := public.claim_provider_webhook_v2('stripe',item.env::public.provider_environment,item.event_id);
    if claim->>'state' is distinct from 'processed' or claim->>'acquired' is distinct from 'false' then
      raise exception 'terminal evidence was claimed again: %',item.event_id;
    end if;
  end loop;
end $regression$;
reset role;
do $assert$
begin
  if not exists(select 1 from public.subscriptions where user_id='55555555-5555-4555-8555-555555555551'
      and plan='premium' and status='active' and stripe_last_event_id='evt_fixture_live') then
    raise exception 'LIVE positive control failed'; end if;
  if exists(select to_jsonb(s) from public.subscriptions s where s.user_id='55555555-5555-4555-8555-555555555552'
      except select snapshot from before_test_membership) then raise exception 'TEST membership changed'; end if;
  if (select count(*) from public.subscriptions where user_id='55555555-5555-4555-8555-555555555552') <> 1 then
    raise exception 'TEST membership count changed'; end if;
  if exists(select to_jsonb(b) from public.stripe_subscription_bindings b except select snapshot from before_bindings)
      or (select count(*) from public.stripe_subscription_bindings) <> (select count(*) from before_bindings) then
    raise exception 'membership binding changed'; end if;
  if (select count(*) from public.provider_webhook_inbox where provider='stripe' and environment='test' and processing_state='processed'
      and disposition_action='evidence_recorded' and disposition_reason='stripe_test_membership_evidence_only'
      and lease_token is null and lease_expires_at is null and processed_at is not null and attempts=1) <> 4 then
    raise exception 'TEST evidence was not recorded exactly once'; end if;
  if exists(select provider_event_id,payload,payload_digest,signature_verified_at from public.provider_webhook_inbox
      where provider='stripe' and environment='test' except select * from before_test_inbox) then
    raise exception 'TEST evidence payload or provenance changed'; end if;
  if not exists(select 1 from public.provider_webhook_inbox where provider='stripe' and environment='live'
      and provider_event_id='evt_fixture_live' and disposition_action='subscription_update') then raise exception 'LIVE disposition changed'; end if;
  if exists(select 1 from public.ledger_journals) or exists(select 1 from public.ledger_postings) then
    raise exception 'membership event unexpectedly produced canonical ledger records'; end if;
end $assert$;
rollback;
\echo 'TEST membership terminal evidence-only regression: PASS'
