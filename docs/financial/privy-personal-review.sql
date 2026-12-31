-- Disposable review only. No credentials, provider calls, writes to existing
-- wallets, deposit routing, signing rights or financial execution.
create table public.privy_wallet_references (
  wallet_id uuid primary key references public.wallets(id) on delete restrict,
  custody_address_id uuid not null unique references public.custody_addresses(id) on delete restrict,
  application_id text not null check (application_id ~ '^[A-Za-z0-9_-]{1,128}$'),
  provider_wallet_id text not null check (provider_wallet_id ~ '^[A-Za-z0-9_-]{1,128}$'),
  environment text not null,
  chain_id integer not null,
  verified_at timestamptz not null,
  revoked_at timestamptz check (revoked_at >= verified_at),
  principal_id uuid references public.identity_principals(id) on delete restrict,
  auth_subject uuid,
  provider_user_id text,
  quorum_id text,
  verified_address text,
  policy_ids text[],
  check ((environment='testnet' and chain_id=84532 and principal_id is null and auth_subject is null
      and provider_user_id is null and quorum_id is null and verified_address is null and policy_ids is null)
    or (environment='production' and chain_id=8453 and principal_id is not null and auth_subject is not null
      and provider_user_id is not null and provider_user_id ~ '^did:privy:[A-Za-z0-9_-]{1,128}$'
      and quorum_id is not null and quorum_id ~ '^[A-Za-z0-9_-]{1,128}$'
      and verified_address is not null and verified_address ~ '^0x[0-9a-f]{40}$'
      and verified_address <> '0x'||repeat('0',40)
      and policy_ids is not null and cardinality(policy_ids)>0 and array_position(policy_ids,null) is null)),
  unique(application_id, provider_wallet_id)
);
alter table public.privy_wallet_references enable row level security;
revoke all on public.privy_wallet_references from public, anon, authenticated, service_role;

create function public.inspect_personal_privy_binding(
  p_subject uuid, p_principal uuid, p_application text, p_wallet text
) returns table ("ownerId" uuid, "appId" text, "providerWalletId" text,
                 address text, environment text, "chainId" integer)
language sql stable security definer set search_path = pg_catalog
as $$
  select w.profile_id, r.application_id, r.provider_wallet_id, a.address, r.environment, r.chain_id
  from public.privy_wallet_references r
  join public.wallets w on w.id = r.wallet_id and w.provider = 'privy'
  join public.investment_portfolios f on f.id = w.portfolio_id and f.profile_id = w.profile_id
  join public.custody_addresses a on a.id = r.custody_address_id
    and a.wallet_id = w.id and a.profile_id = w.profile_id
  join public.identity_principals i on i.id = w.profile_id and i.status = 'ACTIVE'
  join public.identity_provider_subjects s on s.principal_id = i.id
    and s.provider = 'SUPABASE_AUTH' and s.status = 'ACTIVE' and s.revoked_at is null
  where s.provider_subject = p_subject::text and i.id = p_principal
    and r.application_id = p_application and r.provider_wallet_id = p_wallet
    and r.environment = 'testnet' and r.chain_id = 84532 and r.revoked_at is null
    and r.verified_at <= statement_timestamp() and f.status = 'active'
    and a.status = 'active' and a.provider = 'privy'
    and a.network = 'BASE-SEPOLIA' and a.asset = 'USDC'
    and a.address ~ '^0x[0-9a-fA-F]{40}$' and a.address <> '0x' || repeat('0',40)
    and not exists (
      select 1 from public.custody_addresses other
      where other.id <> a.id and other.status = 'active' and other.network = a.network
        and lower(other.address) = lower(a.address)
    )
$$;
revoke all on function public.inspect_personal_privy_binding(uuid,uuid,text,text) from public, anon, authenticated;
grant execute on function public.inspect_personal_privy_binding(uuid,uuid,text,text) to service_role;

-- The production shape is a disposable rehearsal, never an upgrade of test evidence.
create unique index privy_active_personal on public.privy_wallet_references(application_id,principal_id)
  where environment='production' and revoked_at is null;
create unique index privy_active_user on public.privy_wallet_references(application_id,provider_user_id)
  where environment='production' and revoked_at is null;
create unique index privy_active_quorum on public.privy_wallet_references(application_id,quorum_id)
  where environment='production' and revoked_at is null;
create unique index privy_active_address on public.privy_wallet_references(verified_address)
  where environment='production' and revoked_at is null;

create function public.inspect_production_personal_privy_binding(
  p_subject uuid, p_principal uuid, p_application text
) returns table (
  environment text, "accountKind" text, state text, "verifiedAt" timestamptz,
  "revokedAt" timestamptz, "principalId" uuid, "supabaseSubject" uuid, "appId" text,
  "privyUserId" text, "walletId" text, "ownerQuorumId" text, address text, "expectedPolicyIds" text[]
) language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select r.environment,'personal'::text,'verified'::text,r.verified_at,r.revoked_at,
    r.principal_id,r.auth_subject,r.application_id,r.provider_user_id,r.provider_wallet_id,
    r.quorum_id,r.verified_address,r.policy_ids
  from public.privy_wallet_references r
  join public.identity_principals i on i.id=r.principal_id and i.status='ACTIVE'
  join public.identity_provider_subjects s on s.principal_id=i.id and s.provider='SUPABASE_AUTH'
    and s.provider_subject=r.auth_subject::text and s.status='ACTIVE' and s.revoked_at is null
  join public.wallets w on w.id=r.wallet_id and w.profile_id=i.id and w.provider='privy'
  join public.investment_portfolios f on f.id=w.portfolio_id and f.profile_id=i.id and f.status='active'
  join public.custody_addresses a on a.id=r.custody_address_id and a.wallet_id=w.id
    and a.profile_id=i.id and a.provider='privy' and a.status='active'
    and a.network='BASE' and a.asset='USDC' and lower(a.address)=r.verified_address
  where r.application_id=p_application and r.auth_subject=p_subject and r.principal_id=p_principal
    and r.environment='production' and r.chain_id=8453
    and r.revoked_at is null and r.verified_at <= statement_timestamp()
    and not exists (select from public.custody_addresses other where other.id<>a.id
      and other.network=a.network and other.status='active' and lower(other.address)=r.verified_address)
$$;
revoke all on function public.inspect_production_personal_privy_binding(uuid,uuid,text)
  from public,anon,authenticated;
grant execute on function public.inspect_production_personal_privy_binding(uuid,uuid,text) to service_role;
