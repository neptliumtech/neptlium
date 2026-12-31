-- Disposable review only. No credentials, provider calls, writes to existing
-- wallets, deposit routing, signing rights or financial execution.
create table public.privy_wallet_references (
  wallet_id uuid primary key references public.wallets(id) on delete restrict,
  custody_address_id uuid not null unique references public.custody_addresses(id) on delete restrict,
  application_id text not null check (application_id ~ '^[A-Za-z0-9_-]{1,128}$'),
  provider_wallet_id text not null check (provider_wallet_id ~ '^[A-Za-z0-9_-]{1,128}$'),
  environment text not null check (environment = 'testnet'),
  chain_id integer not null check (chain_id = 84532),
  verified_at timestamptz not null,
  revoked_at timestamptz check (revoked_at >= verified_at),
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
