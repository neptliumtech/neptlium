-- Dedicated TEST evidence; no financial posting, self-approval or browser grants.
begin;
create table public.stripe_onramp_sandbox_eligibility (
  funding_intent_id uuid primary key references public.funding_intents(id) on delete restrict,
  owner_id uuid not null references public.identity_principals(id) on delete restrict,
  deposit_route_id uuid not null references public.deposit_routes(id) on delete restrict,
  wallet_address text not null check (wallet_address ~ '^0x[0-9a-fA-F]{40}$' and wallet_address !~* '^0x0{40}$'),
  evidence_reference text not null check (evidence_reference ~ '^[A-Za-z0-9_-]{8,128}$'),
  verified_at timestamptz not null default now(),
  expires_at timestamptz not null check (expires_at > verified_at and expires_at <= verified_at + interval '24 hours'),
  revoked_at timestamptz check (revoked_at >= verified_at)
);
create table public.stripe_onramp_sandbox_consent (
  funding_intent_id uuid primary key references public.stripe_onramp_sandbox_eligibility(funding_intent_id) on delete restrict,
  owner_id uuid not null references public.identity_principals(id) on delete restrict,
  notice_version text not null check (notice_version = 'stripe-onramp-test-v1'),
  -- Reference to separately collected consent evidence. Never card, KYC or personal data.
  evidence_reference text not null check (evidence_reference ~ '^[A-Za-z0-9_-]{8,128}$'),
  accepted_at timestamptz not null default now(),
  revoked_at timestamptz check (revoked_at >= accepted_at)
);
alter table public.stripe_onramp_sandbox_eligibility enable row level security;
alter table public.stripe_onramp_sandbox_consent enable row level security;
revoke all on public.stripe_onramp_sandbox_eligibility, public.stripe_onramp_sandbox_consent from public, anon, authenticated, service_role;

-- Only the separately governed server operator may record test eligibility/acceptance.
-- Neither function is exposed by a customer API. No implicit grants or invented approvals.
create function public.record_stripe_onramp_test_eligibility(p_owner uuid,p_intent uuid,p_evidence text,p_expires timestamptz)
returns void language plpgsql security definer set search_path='' as $$
declare route_id uuid; address text;
begin
  select r.id,r.deposit_address into strict route_id,address from public.funding_intents i join public.deposit_routes r
    on r.funding_intent_id=i.id and r.owner_id=i.owner_id
    where i.id=p_intent and i.owner_id=p_owner and i.environment='test' and i.state='authorized'
    and i.rail='USDC_BASE' and i.asset='USDC' and i.network='BASE'
    and r.environment='test' and r.status='active' and r.asset=i.asset and r.network=i.network
    and r.memo_or_tag is null and r.deposit_address ~ '^0x[0-9a-fA-F]{40}$'
    and r.deposit_address !~* '^0x0{40}$' for share of i,r;
  insert into public.stripe_onramp_sandbox_eligibility(funding_intent_id,owner_id,deposit_route_id,wallet_address,evidence_reference,expires_at)
    values(p_intent,p_owner,route_id,address,p_evidence,p_expires);
end; $$;

create function public.record_stripe_onramp_test_consent(p_owner uuid,p_intent uuid,p_notice text,p_evidence text)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform 1 from public.stripe_onramp_sandbox_eligibility e join public.funding_intents i
    on i.id=e.funding_intent_id and i.owner_id=e.owner_id
    where e.funding_intent_id=p_intent and e.owner_id=p_owner and e.revoked_at is null
    and e.expires_at>now() and i.environment='test' and i.state='authorized'
    and i.rail='USDC_BASE' and i.asset='USDC' and i.network='BASE'
    and exists(select 1 from public.deposit_routes r where r.id=e.deposit_route_id and r.funding_intent_id=i.id and r.owner_id=i.owner_id
      and r.environment='test' and r.status='active' and r.asset=i.asset and r.network=i.network
      and r.memo_or_tag is null and r.deposit_address=e.wallet_address) for share of e,i;
  if not found then raise exception 'test eligibility unavailable'; end if;
  insert into public.stripe_onramp_sandbox_consent(funding_intent_id,owner_id,notice_version,evidence_reference)
    values(p_intent,p_owner,p_notice,p_evidence);
end; $$;

create function public.revoke_stripe_onramp_test_consent(p_owner uuid,p_intent uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  update public.stripe_onramp_sandbox_eligibility set revoked_at=coalesce(revoked_at,now())
    where owner_id=p_owner and funding_intent_id=p_intent;
  if not found then raise exception 'test evidence unavailable'; end if;
  update public.stripe_onramp_sandbox_consent set revoked_at=coalesce(revoked_at,now())
    where owner_id=p_owner and funding_intent_id=p_intent;
end; $$;

-- Return only the minimal current receipt; expired, revoked, wrong owner, route
-- or environment returns zero rows. No customer or provider evidence reference.
create function public.get_stripe_onramp_test_consent(p_owner uuid,p_intent uuid)
returns table(owner_id uuid,funding_intent_id uuid,notice_version text,accepted_at timestamptz,revoked_at timestamptz)
language sql security definer set search_path='' stable as $$
  select c.owner_id,c.funding_intent_id,c.notice_version,c.accepted_at,c.revoked_at
  from public.stripe_onramp_sandbox_consent c
  join public.stripe_onramp_sandbox_eligibility e on e.funding_intent_id=c.funding_intent_id and e.owner_id=c.owner_id
  join public.funding_intents i on i.id=c.funding_intent_id and i.owner_id=c.owner_id
  where c.owner_id=p_owner and c.funding_intent_id=p_intent
    and c.revoked_at is null and e.revoked_at is null and e.expires_at>now()
    and i.environment='test' and i.state='authorized' and i.rail='USDC_BASE' and i.asset='USDC' and i.network='BASE'
    and exists(select 1 from public.deposit_routes r where r.id=e.deposit_route_id and r.funding_intent_id=i.id and r.owner_id=i.owner_id
      and r.environment='test' and r.status='active' and r.asset=i.asset and r.network=i.network
      and r.memo_or_tag is null and r.deposit_address=e.wallet_address);
$$;

revoke all on function public.record_stripe_onramp_test_eligibility(uuid,uuid,text,timestamptz),
 public.record_stripe_onramp_test_consent(uuid,uuid,text,text),
 public.revoke_stripe_onramp_test_consent(uuid,uuid),
 public.get_stripe_onramp_test_consent(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.record_stripe_onramp_test_eligibility(uuid,uuid,text,timestamptz),
 public.record_stripe_onramp_test_consent(uuid,uuid,text,text),
 public.revoke_stripe_onramp_test_consent(uuid,uuid),
 public.get_stripe_onramp_test_consent(uuid,uuid) to service_role;
-- Recheck the exact current receipt under shared database locks before reserving or binding.
create or replace function public.reserve_stripe_onramp_sandbox(p_owner uuid, p_intent uuid, p_address text)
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
  perform 1 from public.stripe_onramp_sandbox_eligibility e
    join public.stripe_onramp_sandbox_consent c on c.funding_intent_id=e.funding_intent_id and c.owner_id=e.owner_id
    where e.owner_id=p_owner and e.funding_intent_id=p_intent and e.deposit_route_id=route_id
      and e.wallet_address=p_address and e.revoked_at is null and e.expires_at>now()
      and c.revoked_at is null for share of e,c;
  if not found then raise exception 'onramp consent or eligibility unavailable'; end if;
  insert into public.stripe_onramp_sandbox_sessions(funding_intent_id,owner_id,deposit_route_id,wallet_address)
    values(p_intent,p_owner,route_id,p_address) on conflict(funding_intent_id) do nothing;
  select * into result from public.stripe_onramp_sandbox_sessions where funding_intent_id=p_intent for update;
  if result.owner_id<>p_owner or result.wallet_address<>p_address or result.deposit_route_id<>route_id
    then raise exception 'onramp reservation conflict'; end if;
  return result;
end; $$;
create or replace function public.bind_stripe_onramp_sandbox(p_owner uuid,p_intent uuid,p_session text)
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
    join public.stripe_onramp_sandbox_eligibility e on e.funding_intent_id=i.id and e.owner_id=i.owner_id
      and e.deposit_route_id=r.id and e.wallet_address=r.deposit_address
    join public.stripe_onramp_sandbox_consent c on c.funding_intent_id=e.funding_intent_id and c.owner_id=e.owner_id
    where s.owner_id=p_owner and i.id=p_intent and i.environment='test' and i.state='authorized'
      and i.rail='USDC_BASE' and i.asset='USDC' and i.network='BASE'
      and r.environment='test' and r.asset=i.asset and r.network=i.network
      and r.status='active' and r.memo_or_tag is null and r.deposit_address=s.wallet_address
      and e.revoked_at is null and e.expires_at>now() and c.revoked_at is null
    for share of i,r,e,c;
  if not found then raise exception 'onramp route unavailable'; end if;
  update public.stripe_onramp_sandbox_sessions set stripe_session_id=p_session
    where funding_intent_id=p_intent and owner_id=p_owner
      and (stripe_session_id is null or stripe_session_id=p_session)
    returning * into result;
  if not found then raise exception 'onramp binding conflict'; end if;
  return result;
end; $$;

commit;
