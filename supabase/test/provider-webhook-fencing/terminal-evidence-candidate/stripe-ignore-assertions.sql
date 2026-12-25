-- Disposable synthetic inbox fixtures only. Expected historical RED: a valid
-- lease holder can terminally discard a bound cancellation.
begin;
insert into auth.users(id) values
 ('55555555-5555-4555-8555-555555555571'),('55555555-5555-4555-8555-555555555572');
insert into public.subscriptions(user_id,plan,status,stripe_customer_id,stripe_subscription_id)
values ('55555555-5555-4555-8555-555555555571','premium','active','cus_ignore_live','sub_ignore_live'),
       ('55555555-5555-4555-8555-555555555572','premium','active','cus_ignore_test','sub_ignore_test');
insert into public.stripe_subscription_bindings(subscription_row_id,environment,customer_id,subscription_id,plan)
select id,case when stripe_customer_id='cus_ignore_live' then 'live'::public.provider_environment else 'test'::public.provider_environment end,
  stripe_customer_id,stripe_subscription_id,'premium' from public.subscriptions;

create temporary table ignore_cases (
  seq integer, env public.provider_environment, event_id text, event_type text,
  obj jsonb, reason text, expected_error text, valid_reason text, overrides jsonb default '{}'::jsonb
);
insert into ignore_cases(seq,env,event_id,event_type,obj,reason,expected_error,valid_reason) values
 (1,'live','evt_ignore_live_delete','customer.subscription.deleted','{"id":"sub_ignore_live","customer":"cus_ignore_live","status":"canceled"}','unsupported_event_type','Stripe ignore classification mismatch',null),
 (2,'test','evt_ignore_test_delete','customer.subscription.deleted','{"id":"sub_ignore_test","customer":"cus_ignore_test","status":"canceled"}','unsupported_subscription_state','Stripe ignore classification mismatch',null),
 (3,'live','evt_ignore_paid_checkout','checkout.session.completed','{"mode":"subscription","payment_status":"paid","customer":"cus_ignore_live","subscription":"sub_ignore_live","metadata":{"plan":"pro","user_id":"55555555-5555-4555-8555-555555555571"}}','checkout_payment_unconfirmed','Stripe ignore classification mismatch',null),
 (4,'test','evt_ignore_test_paid_checkout','checkout.session.completed','{"mode":"subscription","payment_status":"paid","customer":"cus_ignore_test","subscription":"sub_ignore_test","metadata":{"plan":"pro","user_id":"55555555-5555-4555-8555-555555555572"}}','stripe_capital_funding_not_enabled','Stripe ignore classification mismatch',null),
 (20,'live','evt_ignore_invoice','invoice.paid','{}','unsupported_event_type','Stripe ignore classification mismatch','invoice_requires_subscription_sync'),
 (21,'test','evt_ignore_payment','checkout.session.completed','{"mode":"payment"}','stripe_capital_funding_not_enabled',null,'stripe_capital_funding_not_enabled'),
 (22,'live','evt_ignore_setup','checkout.session.completed','{"mode":"setup"}','stripe_capital_funding_not_enabled',null,'stripe_capital_funding_not_enabled'),
 (23,'test','evt_ignore_unpaid','checkout.session.completed','{"mode":"subscription","payment_status":"unpaid"}','checkout_payment_unconfirmed',null,'checkout_payment_unconfirmed'),
 (24,'live','evt_ignore_no_payment','checkout.session.completed','{"mode":"subscription","payment_status":"no_payment_required"}','checkout_payment_unconfirmed',null,'checkout_payment_unconfirmed'),
 (25,'live','evt_ignore_unknown_status','customer.subscription.updated','{"status":"future_state"}','unsupported_subscription_state',null,'unsupported_subscription_state'),
 (26,'test','evt_ignore_unknown_type','payment_intent.created','{}','unsupported_event_type',null,'unsupported_event_type'),
 (27,'test','evt_ignore_bad_status','customer.subscription.updated','{}','unsupported_subscription_state','invalid Stripe ignore evidence',null),
 (28,'live','evt_ignore_bad_checkout','checkout.session.completed','{}','stripe_capital_funding_not_enabled','invalid Stripe ignore evidence',null),
 (29,'live','evt_ignore_bad_payment_status','checkout.session.completed','{"mode":"subscription","payment_status":"bogus"}','checkout_payment_unconfirmed','invalid Stripe ignore evidence',null);
insert into ignore_cases(seq,env,event_id,event_type,obj,reason,expected_error,valid_reason)
select 10+ord::integer,'live','evt_ignore_status_'||status,'customer.subscription.updated',
  jsonb_build_object('id','sub_ignore_live','customer','cus_ignore_live','status',status),
  'unsupported_subscription_state','Stripe ignore classification mismatch',null
from unnest(array['active','canceled','past_due','trialing','incomplete','incomplete_expired','unpaid','paused']) with ordinality v(status,ord);
insert into ignore_cases(seq,env,event_id,event_type,obj,reason,expected_error,valid_reason,overrides) values
 (30,'live','evt_ignore_bad_env','invoice.paid','{}','invoice_requires_subscription_sync','invalid Stripe ignore evidence',null,'{"livemode":false}'),
 (31,'test','evt_ignore_bad_id','invoice.paid','{}','invoice_requires_subscription_sync','invalid Stripe ignore evidence',null,'{"id":"evt_other"}'),
 (32,'live','evt_ignore_bad_time','invoice.paid','{}','invoice_requires_subscription_sync','invalid Stripe ignore evidence',null,'{"created":"12345"}'),
 (33,'test','evt_ignore_unsafe_time','invoice.paid','{}','invoice_requires_subscription_sync','invalid Stripe ignore evidence',null,'{"created":9007199254740992}'),
 (34,'live','evt_ignore_bad_type','invoice.paid','{}','invoice_requires_subscription_sync','invalid Stripe ignore evidence',null,'{"type":123}');

insert into public.provider_webhook_inbox(provider,environment,provider_event_id,payload,payload_digest,signature_verified_at)
select 'stripe',env,event_id,jsonb_build_object('id',event_id,'type',event_type,'livemode',env='live','created',12345,
 'data',jsonb_build_object('object',obj))||overrides,'synthetic-'||event_id,clock_timestamp() from ignore_cases;
create temporary table before_ignore_membership as select to_jsonb(s) snapshot from public.subscriptions s;
create temporary table before_ignore_inbox as select provider_event_id,payload,payload_digest,signature_verified_at from public.provider_webhook_inbox;
grant select on ignore_cases to service_role;

set local role service_role;
do $regression$
declare
  item record; claim jsonb; result jsonb; disposition jsonb;
begin
  for item in select * from ignore_cases order by seq loop
    claim := public.claim_provider_webhook_v2('stripe',item.env,item.event_id);
    if claim->>'acquired' is distinct from 'true' or claim->>'token' is null then raise exception 'no ignore test lease'; end if;
    disposition := jsonb_build_object('action','ignored','reason',item.reason);
    if item.expected_error is not null then
      begin
        perform public.finish_provider_webhook_v2('stripe',item.env,item.event_id,(claim->>'token')::uuid,disposition);
        raise exception 'Stripe actionable ignore was accepted';
      exception when raise_exception then if sqlerrm <> item.expected_error then raise; end if; end;
      if not exists(select 1 from public.provider_webhook_inbox where provider='stripe' and environment=item.env
        and provider_event_id=item.event_id and processing_state='processing' and processed_at is null
        and attempts=1 and lease_token=(claim->>'token')::uuid and disposition_action is null and disposition_reason is null) then
        raise exception 'denied Stripe ignore changed lease or state';
      end if;
    end if;
    if item.valid_reason is not null then
      -- Even a permitted ignore cannot include an asserted mutation command.
      begin
        perform public.finish_provider_webhook_v2('stripe',item.env,item.event_id,(claim->>'token')::uuid,
          jsonb_build_object('action','ignored','reason',item.valid_reason,'command','{}'::jsonb));
        raise exception 'Stripe ignore with command was accepted';
      exception when raise_exception then if sqlerrm <> 'Stripe ignore classification mismatch' then raise; end if; end;
      result := public.finish_provider_webhook_v2('stripe',item.env,item.event_id,(claim->>'token')::uuid,
        jsonb_build_object('action','ignored','reason',item.valid_reason));
      if result->>'state' is distinct from 'processed' then raise exception 'valid ignore did not complete'; end if;
      claim := public.claim_provider_webhook_v2('stripe',item.env,item.event_id);
      if claim->>'acquired' is distinct from 'false' or claim->>'state' is distinct from 'processed' then
        raise exception 'terminal ignore replay acquired another lease';
      end if;
    end if;
  end loop;
end $regression$;
reset role;
do $before_cancellation$
begin
  if exists(select to_jsonb(s) from public.subscriptions s except select snapshot from before_ignore_membership)
     or (select count(*) from public.subscriptions) <> 2 then raise exception 'ignore changed canonical membership'; end if;
  if (select count(*) from public.provider_webhook_inbox where processing_state='processed' and disposition_action='ignored') <> 7 then
    raise exception 'unexpected ignore completion count'; end if;
  if exists(select 1 from public.provider_webhook_inbox i join ignore_cases c on i.provider_event_id=c.event_id
    where c.valid_reason is not null and (i.disposition_reason is distinct from c.valid_reason or i.lease_token is not null
       or i.attempts<>1 or i.processed_at is null)) then raise exception 'incorrect terminal ignore evidence'; end if;
end $before_cancellation$;

-- Recover the still-current lease and process each cancellation correctly.
set local role service_role;
do $cancellation$
declare item record; token uuid; result jsonb;
begin
  for item in select * from ignore_cases where seq in (1,2) order by seq loop
    select lease_token into token from public.provider_webhook_inbox
      where provider='stripe' and environment=item.env and provider_event_id=item.event_id;
    result := public.finish_provider_webhook_v2('stripe',item.env,item.event_id,token,
      jsonb_build_object('action','subscription_update','reason','supported_subscription_event',
        'command',jsonb_build_object('kind','sync_subscription','eventId',item.event_id,'environment',item.env,
          'eventCreated',12345,'customerId',item.obj->>'customer','subscriptionId',item.obj->>'id','status','canceled')));
    if result->>'state' is distinct from 'processed' then raise exception 'correct cancellation did not complete'; end if;
  end loop;
end $cancellation$;
reset role;
do $assert$
begin
  if not exists(select 1 from public.subscriptions where stripe_customer_id='cus_ignore_live'
    and plan='free' and status='canceled' and stripe_last_event_id='evt_ignore_live_delete') then raise exception 'LIVE cancellation control failed'; end if;
  if not exists(select 1 from public.subscriptions s join before_ignore_membership b on to_jsonb(s)=b.snapshot
    where s.stripe_customer_id='cus_ignore_test') then raise exception 'TEST cancellation changed canonical membership'; end if;
  if not exists(select 1 from public.provider_webhook_inbox where provider_event_id='evt_ignore_test_delete'
    and disposition_action='evidence_recorded' and disposition_reason='stripe_test_membership_evidence_only') then raise exception 'TEST cancellation did not record evidence'; end if;
  if exists(select provider_event_id,payload,payload_digest,signature_verified_at from public.provider_webhook_inbox
    except select * from before_ignore_inbox) or (select count(*) from public.provider_webhook_inbox)<>(select count(*) from before_ignore_inbox) then
    raise exception 'ignore evidence provenance changed'; end if;
  if exists(select 1 from public.ledger_journals) or exists(select 1 from public.ledger_postings)
    or exists(select 1 from public.provider_observation_evidence_v2) then raise exception 'ignore unexpectedly produced financial records'; end if;
end $assert$;
rollback;
