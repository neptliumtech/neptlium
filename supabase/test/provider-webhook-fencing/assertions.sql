-- Behavioural and privilege assertions for
-- 20261206120000_fenced_provider_webhooks_and_nxn_membership.sql.
-- Runs against a disposable database where the migration is applied (CI fixture chain or a
-- local `supabase start` full chain). Everything below runs in one transaction that is
-- always rolled back. Synthetic identities only; never target a remote database.

\set ON_ERROR_STOP on
begin;

create function pg_temp.expect_error(p_sql text, p_pattern text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlerrm !~* p_pattern then
      raise exception 'expected error matching %, got: %', p_pattern, sqlerrm;
    end if;
    return;
  end;
  raise exception 'expected error matching %, statement succeeded: %', p_pattern, p_sql;
end $$;

create function pg_temp.check(p_ok boolean, p_message text) returns void
language plpgsql as $$
begin
  if p_ok is not true then raise exception 'assertion failed: %', p_message; end if;
end $$;

-- 1. NXN-COM-001 plan values exist and historical values are preserved.
select pg_temp.check(
  enum_range(null::public.subscription_plan)::text[] @>
    array['free','pro','elite','premium','private','signature','institutional'],
  'subscription_plan carries Essential (free), legacy and NXN paid values');

-- 2. Inbox namespaces: stripe_v2 accepted, unknown providers rejected.
select pg_temp.expect_error($q$insert into public.provider_webhook_inbox(provider,environment,provider_event_id,payload,payload_digest,signature_verified_at)
  values('paypal','test','evt_x','{}','d',now())$q$, 'provider_check');

-- 3. Least privilege: browser roles execute nothing; service_role executes only v2; legacy revoked.
select pg_temp.check(not has_function_privilege(r, f, 'execute'), r || ' must not execute ' || f)
from unnest(array['anon','authenticated']) r,
     unnest(array[
       'public.claim_provider_webhook_v2(text,public.provider_environment,text)',
       'public.renew_provider_webhook_v2(text,public.provider_environment,text,uuid)',
       'public.finish_provider_webhook_v2(text,public.provider_environment,text,uuid,jsonb)',
       'public.fail_provider_webhook_v2(text,public.provider_environment,text,uuid,text)',
       'public.due_provider_webhooks_v2(integer)',
       'public.due_scoped_provider_webhooks_v2(integer,text,public.provider_environment)']) f;
select pg_temp.check(has_function_privilege('service_role', f, 'execute'), 'service_role executes ' || f)
from unnest(array[
  'public.claim_provider_webhook_v2(text,public.provider_environment,text)',
  'public.finish_provider_webhook_v2(text,public.provider_environment,text,uuid,jsonb)',
  'public.fail_provider_webhook_v2(text,public.provider_environment,text,uuid,text)',
  'public.due_scoped_provider_webhooks_v2(integer,text,public.provider_environment)']) f;
select pg_temp.check(not has_function_privilege('service_role', f, 'execute'), 'legacy bypass revoked: ' || f)
from unnest(array[
  'public.claim_provider_webhook(text,public.provider_environment,text,integer)',
  'public.complete_provider_webhook(text,public.provider_environment,text)',
  'public.complete_provider_webhook(text,public.provider_environment,text,text,text)',
  'public.fail_provider_webhook(text,public.provider_environment,text,text,integer)']) f;
select pg_temp.check(not has_table_privilege(r, t, p), r || ' has no ' || p || ' on ' || t)
from unnest(array['anon','authenticated','service_role']) r,
     unnest(array['public.stripe_subscription_bindings','public.provider_observation_evidence_v2']) t,
     unnest(array['insert','update','delete','truncate']) p;
select pg_temp.check(not has_table_privilege(r, t, 'select'), r || ' cannot read ' || t)
from unnest(array['anon','authenticated']) r,
     unnest(array['public.stripe_subscription_bindings','public.provider_observation_evidence_v2']) t;

-- Synthetic member. Works on both the CI fixture and the full Supabase chain.
do $$
declare uid constant uuid := '22222222-2222-4222-8222-222222222222';
begin
  if exists (select 1 from information_schema.columns where table_schema='auth' and table_name='users' and column_name='email') then
    execute format('insert into auth.users(id,email) values(%L,%L)', uid, 'member@fencing.test');
  else
    insert into auth.users(id) values (uid);
  end if;
  if to_regclass('public.profiles') is not null then
    execute format('insert into public.profiles(id,email) values(%L,%L) on conflict (id) do nothing', uid, 'member@fencing.test');
  end if;
  if exists (select 1 from public.subscriptions where user_id = uid) then
    update public.subscriptions set plan='free', status='active',
      stripe_customer_id='cus_fx', stripe_subscription_id='sub_fx' where user_id = uid;
  else
    insert into public.subscriptions(user_id,plan,status,stripe_customer_id,stripe_subscription_id)
      values (uid,'free','active','cus_fx','sub_fx');
  end if;
  insert into public.stripe_subscription_bindings(subscription_row_id,environment,customer_id,subscription_id,plan)
    select id,'test','cus_fx','sub_fx','premium' from public.subscriptions where user_id = uid;
end $$;
select pg_temp.expect_error($q$insert into public.stripe_subscription_bindings(subscription_row_id,environment,customer_id,subscription_id,plan)
  select id,'live','cus_x','sub_x','gold' from public.subscriptions limit 1$q$, 'plan_check');

create function pg_temp.seed(p_provider text, p_payload jsonb) returns void
language sql as $$
  insert into public.provider_webhook_inbox(provider,environment,provider_event_id,payload,payload_digest,signature_verified_at)
  values (p_provider,'test',p_payload->>'id',p_payload,'fixture-digest',now());
$$;
select pg_temp.seed('stripe', jsonb_build_object('id','evt_checkout','created',100,'livemode',false,
  'type','checkout.session.completed','data',jsonb_build_object('object',jsonb_build_object(
    'mode','subscription','payment_status','paid','customer','cus_fx','subscription','sub_fx',
    'metadata',jsonb_build_object('user_id','22222222-2222-4222-8222-222222222222','plan','premium')))));
select pg_temp.seed('stripe', jsonb_build_object('id','evt_deleted','created',200,'livemode',false,
  'type','customer.subscription.deleted','data',jsonb_build_object('object',jsonb_build_object(
    'id','sub_fx','customer','cus_fx','status','canceled'))));
select pg_temp.seed('stripe', jsonb_build_object('id','evt_stale','created',150,'livemode',false,
  'type','customer.subscription.updated','data',jsonb_build_object('object',jsonb_build_object(
    'id','sub_fx','customer','cus_fx','status','active'))));
select pg_temp.seed('stripe_v2', jsonb_build_object('id','evt_thin','object','v2.core.event','livemode',false,
  'type','v1.billing.meter.error_report_triggered','created','2026-12-06T12:00:00.000Z',
  'related_object',jsonb_build_object('id','mtr_1','type','billing.meter','url','/v1/billing/meters/mtr_1')));
select pg_temp.seed('alchemy', jsonb_build_object('id','whevt_1','type','ADDRESS_ACTIVITY'));
-- Alchemy observations are live-only; reseed the scoped-recovery row as live.
update public.provider_webhook_inbox set environment='live' where provider='alchemy';

set local role service_role;

create function pg_temp.claim(p_provider text, p_id text) returns jsonb language sql as $$
  select public.claim_provider_webhook_v2(p_provider,'test',p_id);
$$;
create function pg_temp.sub() returns public.subscriptions language sql as $$
  select * from public.subscriptions where user_id='22222222-2222-4222-8222-222222222222';
$$;

-- 4. Single owner per lease; the second claim is refused while the lease is held.
create temp table lease(provider text, id text, token uuid) on commit drop;
insert into lease select 'stripe','evt_checkout',(pg_temp.claim('stripe','evt_checkout')->>'token')::uuid;
select pg_temp.check((pg_temp.claim('stripe','evt_checkout')->>'acquired')::boolean = false, 'second claim refused');

-- 5. A forged token never completes; the owner activates the bound NXN plan atomically.
select pg_temp.expect_error($q$select public.finish_provider_webhook_v2('stripe','test','evt_checkout',gen_random_uuid(),'{"action":"ignored","reason":"unsupported_event_type"}')$q$, 'fence lost');
select pg_temp.expect_error(format($q$select public.finish_provider_webhook_v2('stripe','test','evt_checkout',%L,'{"action":"evidence_recorded","reason":"x"}')$q$,
  (select token from lease where id='evt_checkout')), 'invalid disposition for provider');
select public.finish_provider_webhook_v2('stripe','test','evt_checkout',(select token from lease where id='evt_checkout'),
  jsonb_build_object('action','subscription_update','reason','supported_subscription_event','command',jsonb_build_object(
    'kind','activate_checkout','userId','22222222-2222-4222-8222-222222222222','plan','premium',
    'customerId','cus_fx','subscriptionId','sub_fx','environment','test','eventId','evt_checkout','eventCreated',100)));
select pg_temp.check((pg_temp.sub()).plan::text = 'premium' and (pg_temp.sub()).status::text = 'active', 'checkout activates bound premium plan');
select pg_temp.check((pg_temp.claim('stripe','evt_checkout')->>'state') = 'processed', 'processed event is a duplicate');

-- 6. Cancellation removes the paid plan; a strictly older event never reverses it.
insert into lease select 'stripe','evt_deleted',(pg_temp.claim('stripe','evt_deleted')->>'token')::uuid;
select public.finish_provider_webhook_v2('stripe','test','evt_deleted',(select token from lease where id='evt_deleted'),
  jsonb_build_object('action','subscription_update','reason','supported_subscription_event','command',jsonb_build_object(
    'kind','sync_subscription','customerId','cus_fx','subscriptionId','sub_fx','status','canceled',
    'environment','test','eventId','evt_deleted','eventCreated',200)));
select pg_temp.check((pg_temp.sub()).plan::text = 'free' and (pg_temp.sub()).status::text = 'canceled', 'cancellation returns to Essential');
insert into lease select 'stripe','evt_stale',(pg_temp.claim('stripe','evt_stale')->>'token')::uuid;
select public.finish_provider_webhook_v2('stripe','test','evt_stale',(select token from lease where id='evt_stale'),
  jsonb_build_object('action','subscription_update','reason','supported_subscription_event','command',jsonb_build_object(
    'kind','sync_subscription','customerId','cus_fx','subscriptionId','sub_fx','status','active',
    'environment','test','eventId','evt_stale','eventCreated',150)));
select pg_temp.check((pg_temp.sub()).status::text = 'canceled', 'stale event does not reactivate');

-- 7. Thin events are evidence only and can never mutate a subscription.
insert into lease select 'stripe_v2','evt_thin',(pg_temp.claim('stripe_v2','evt_thin')->>'token')::uuid;
select pg_temp.expect_error(format($q$select public.finish_provider_webhook_v2('stripe_v2','test','evt_thin',%L,'{"action":"subscription_update","reason":"supported_subscription_event"}')$q$,
  (select token from lease where id='evt_thin')), 'invalid disposition for provider');
select pg_temp.expect_error(format($q$select public.finish_provider_webhook_v2('stripe_v2','test','evt_thin',%L,'{"action":"evidence_recorded","reason":"other"}')$q$,
  (select token from lease where id='evt_thin')), 'invalid Stripe thin event evidence');
select public.finish_provider_webhook_v2('stripe_v2','test','evt_thin',(select token from lease where id='evt_thin'),
  '{"action":"evidence_recorded","reason":"stripe_thin_event_evidence_only"}');
select pg_temp.check((select processing_state='processed' and disposition_reason='stripe_thin_event_evidence_only'
  from public.provider_webhook_inbox where provider='stripe_v2' and provider_event_id='evt_thin'), 'thin event recorded as evidence');
select pg_temp.check((pg_temp.sub()).status::text = 'canceled', 'thin event left the subscription unchanged');

-- 8. Scoped recovery returns only the requested provider and refuses other scopes.
select pg_temp.check((select array_agg(provider) from public.due_scoped_provider_webhooks_v2(10,'alchemy','live')) = array['alchemy'],
  'scoped recovery returns only alchemy/live');
select pg_temp.expect_error($q$select * from public.due_scoped_provider_webhooks_v2(10,'stripe','test')$q$, 'invalid scoped recovery');
select pg_temp.expect_error($q$select * from public.due_provider_webhooks_v2(101)$q$, 'invalid batch size');

-- 9. Failures back off and dead-letter after bounded attempts.
reset role;
select pg_temp.seed('stripe', jsonb_build_object('id','evt_fail','created',300,'livemode',false,'type','invoice.paid'));
set local role service_role;
do $$
declare c jsonb; i integer;
begin
  for i in 1..8 loop
    reset role;
    update public.provider_webhook_inbox set next_attempt_at=null where provider_event_id='evt_fail';
    set local role service_role;
    c := public.claim_provider_webhook_v2('stripe','test','evt_fail');
    if (c->>'acquired')::boolean is not true then raise exception 'attempt % not acquired: %', i, c; end if;
    perform public.fail_provider_webhook_v2('stripe','test','evt_fail',(c->>'token')::uuid,'fixture_failure');
  end loop;
end $$;
reset role;
select pg_temp.check((select processing_state='dead_letter' and attempts=8 and dead_lettered_at is not null
  from public.provider_webhook_inbox where provider_event_id='evt_fail'), 'eighth failure dead-letters');

rollback;
\echo 'provider webhook fencing assertions: PASS'
