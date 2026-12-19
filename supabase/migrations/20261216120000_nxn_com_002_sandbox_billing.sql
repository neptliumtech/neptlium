-- Forward candidate. Isolated sandbox records; no provider activation or entitlement grants.
create table public.nxn_com_002_sandbox_customers (
  owner_id uuid primary key references auth.users(id) on delete restrict,
  stripe_customer_id text not null unique check (stripe_customer_id ~ '^cus_[A-Za-z0-9_]+$'),
  environment text not null default 'test' check(environment='test')
);
create table public.nxn_com_002_sandbox_checkout (
  owner_id uuid primary key references public.nxn_com_002_sandbox_customers(owner_id) on delete restrict,
  catalog_version text not null default 'NXN-COM-002' check(catalog_version='NXN-COM-002'),
  environment text not null default 'test' check(environment='test'),
  plan text not null check(plan in ('plus','pro')),
  billing_interval text not null check(billing_interval in ('month','year')),
  stripe_price_id text not null check(stripe_price_id ~ '^price_[A-Za-z0-9_]+$'),
  stripe_session_id text unique check(stripe_session_id ~ '^cs_test_[A-Za-z0-9_]+$'),
  created_at timestamptz not null default now()
);
alter table public.nxn_com_002_sandbox_customers enable row level security;
alter table public.nxn_com_002_sandbox_checkout enable row level security;
revoke all on public.nxn_com_002_sandbox_customers,public.nxn_com_002_sandbox_checkout from public,anon,authenticated,service_role;
grant select,insert on public.nxn_com_002_sandbox_customers to service_role;
grant select on public.nxn_com_002_sandbox_checkout to service_role;
create function public.reserve_nxn_com_002_sandbox_checkout(p_owner uuid,p_plan text,p_interval text,p_price text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare customer text; r public.nxn_com_002_sandbox_checkout;
begin
  select stripe_customer_id into customer from public.nxn_com_002_sandbox_customers where owner_id=p_owner for share;
  if customer is null then raise exception 'sandbox customer unavailable'; end if;
  insert into public.nxn_com_002_sandbox_checkout(owner_id,plan,billing_interval,stripe_price_id)
    values(p_owner,p_plan,p_interval,p_price) on conflict(owner_id) do nothing;
  select * into r from public.nxn_com_002_sandbox_checkout where owner_id=p_owner for update;
  if r.plan is distinct from p_plan or r.billing_interval is distinct from p_interval or r.stripe_price_id is distinct from p_price then raise exception 'checkout reservation conflict'; end if;
  return jsonb_build_object('customer',customer,'stripe_session_id',r.stripe_session_id,'created_at',r.created_at);
end; $$;
create function public.bind_nxn_com_002_sandbox_checkout(p_owner uuid,p_session text)
returns text language plpgsql security definer set search_path=''
as $$
declare s text;
begin
  if p_session is null then raise exception 'missing session'; end if;
  update public.nxn_com_002_sandbox_checkout set stripe_session_id=p_session where owner_id=p_owner
    and (stripe_session_id is null or stripe_session_id=p_session) returning stripe_session_id into s;
  if not found then raise exception 'checkout binding conflict'; end if;
  return s;
end; $$;
revoke all on function public.reserve_nxn_com_002_sandbox_checkout(uuid,text,text,text), public.bind_nxn_com_002_sandbox_checkout(uuid,text) from public,anon,authenticated;
grant execute on function public.reserve_nxn_com_002_sandbox_checkout(uuid,text,text,text), public.bind_nxn_com_002_sandbox_checkout(uuid,text) to service_role;
