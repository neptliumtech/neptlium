-- Forward candidate: isolated local validation only. No hosted application or live execution authorized.
-- Keep SECURITY DEFINER creation and privilege fencing in one transaction.
begin;
create table public.stripe_onramp_sandbox_sessions (
  funding_intent_id uuid primary key references public.funding_intents(id) on delete restrict,
  owner_id uuid not null references public.identity_principals(id) on delete restrict,
  deposit_route_id uuid not null references public.deposit_routes(id) on delete restrict,
  wallet_address text not null check (wallet_address ~ '^0x[0-9a-fA-F]{40}$' and wallet_address !~* '^0x0{40}$'),
  environment text not null default 'test' check (environment = 'test'),
  stripe_session_id text unique check (stripe_session_id ~ '^cos_[A-Za-z0-9_]+$'),
  created_at timestamptz not null default now()
);
alter table public.stripe_onramp_sandbox_sessions enable row level security;
revoke all on public.stripe_onramp_sandbox_sessions from public, anon, authenticated, service_role;
grant select on public.stripe_onramp_sandbox_sessions to service_role;

create function public.reserve_stripe_onramp_sandbox(p_owner uuid, p_intent uuid, p_address text)
returns public.stripe_onramp_sandbox_sessions
language plpgsql security definer set search_path = ''
as $$
declare result public.stripe_onramp_sandbox_sessions; route_id uuid;
begin
  select r.id into route_id from public.funding_intents i
    join public.deposit_routes r on r.funding_intent_id=i.id and r.owner_id=i.owner_id
    where i.id=p_intent and i.owner_id=p_owner and i.environment='test'
      and i.asset='USDC' and i.network='BASE' and i.rail='USDC_BASE' and i.state='authorized'
      and r.environment='test' and r.asset=i.asset and r.network=i.network
      and r.status='active' and r.memo_or_tag is null and r.deposit_address=p_address
    for share of i,r;
  if route_id is null then raise exception 'onramp route unavailable'; end if;
  insert into public.stripe_onramp_sandbox_sessions(funding_intent_id,owner_id,deposit_route_id,wallet_address)
    values(p_intent,p_owner,route_id,p_address) on conflict(funding_intent_id) do nothing;
  select * into result from public.stripe_onramp_sandbox_sessions where funding_intent_id=p_intent for update;
  if result.owner_id<>p_owner or result.wallet_address<>p_address or result.deposit_route_id<>route_id
    then raise exception 'onramp reservation conflict'; end if;
  return result;
end; $$;
create function public.bind_stripe_onramp_sandbox(p_owner uuid,p_intent uuid,p_session text)
returns public.stripe_onramp_sandbox_sessions
language plpgsql security definer set search_path = ''
as $$
declare result public.stripe_onramp_sandbox_sessions;
begin
  if p_session is null then raise exception 'missing session'; end if;
  -- Revalidate eligibility before releasing the provider session to the caller.
  perform 1 from public.stripe_onramp_sandbox_sessions s
    join public.funding_intents i on i.id=s.funding_intent_id and i.owner_id=s.owner_id
    join public.deposit_routes r on r.id=s.deposit_route_id and r.owner_id=s.owner_id and r.funding_intent_id=i.id
    where s.owner_id=p_owner and i.id=p_intent and i.environment='test' and i.state='authorized'
      and i.rail='USDC_BASE' and i.asset='USDC' and i.network='BASE'
      and r.environment='test' and r.asset=i.asset and r.network=i.network
      and r.status='active' and r.memo_or_tag is null and r.deposit_address=s.wallet_address
    for share of i,r;
  if not found then raise exception 'onramp route unavailable'; end if;
  update public.stripe_onramp_sandbox_sessions set stripe_session_id=p_session
    where funding_intent_id=p_intent and owner_id=p_owner
      and (stripe_session_id is null or stripe_session_id=p_session)
    returning * into result;
  if not found then raise exception 'onramp binding conflict'; end if;
  return result;
end; $$;
revoke all on function public.reserve_stripe_onramp_sandbox(uuid,uuid,text) from public, anon, authenticated, service_role;
revoke all on function public.bind_stripe_onramp_sandbox(uuid,uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.reserve_stripe_onramp_sandbox(uuid,uuid,text) to service_role;
grant execute on function public.bind_stripe_onramp_sandbox(uuid,uuid,text) to service_role;
commit;
