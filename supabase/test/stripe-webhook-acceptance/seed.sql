-- Disposable acceptance seed for the Stripe snapshot webhook. Isolated local databases only.
-- Two members: A owns a server-provisioned binding; B owns none. Customer and subscription
-- identifiers are synthetic and never correspond to a real Stripe object.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated',
   'authenticated', 'acceptance.member.a@example.test', '', now(), '{}', '{}', now(), now()),
  ('b0000000-0000-4000-8000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated',
   'authenticated', 'acceptance.member.b@example.test', '', now(), '{}', '{}', now(), now())
on conflict (id) do nothing;

insert into public.profiles (id, email)
select u.id, u.email from auth.users u
where u.id in ('a0000000-0000-4000-8000-00000000000a', 'b0000000-0000-4000-8000-00000000000b')
on conflict (id) do nothing;

insert into public.subscriptions (user_id, plan, status, stripe_customer_id, stripe_subscription_id)
values
  ('a0000000-0000-4000-8000-00000000000a', 'free', 'incomplete', 'cus_AcceptanceA', 'sub_AcceptanceA'),
  ('b0000000-0000-4000-8000-00000000000b', 'free', 'incomplete', null, null)
on conflict (user_id) do update set plan = excluded.plan, status = excluded.status,
  stripe_customer_id = excluded.stripe_customer_id, stripe_subscription_id = excluded.stripe_subscription_id;

-- Only member A has a binding, as a reviewed provisioning workflow would create it.
insert into public.stripe_subscription_bindings (subscription_row_id, environment, customer_id, subscription_id, plan)
select s.id, 'live', 'cus_AcceptanceA', 'sub_AcceptanceA', :'plan'
from public.subscriptions s where s.user_id = 'a0000000-0000-4000-8000-00000000000a'
on conflict (subscription_row_id) do nothing;
commit;
