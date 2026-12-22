-- NPT-WALLET-001C: isolated Dev-only Privy binding registry proposal.
-- Not part of canonical migrations; no production or hosted application.
begin;
create table public.privy_dev_verified_bindings (
  id uuid primary key default gen_random_uuid(),
  principal_id uuid not null references public.identity_principals(id) on delete restrict,
  supabase_subject uuid not null,
  app_id text not null check (app_id ~ '^[A-Za-z0-9_-]{1,128}$'),
  privy_user_id text not null check (privy_user_id ~ '^did:privy:[A-Za-z0-9_-]{1,128}$'),
  wallet_id text not null check (wallet_id ~ '^[A-Za-z0-9_-]{1,128}$'),
  owner_quorum_id text not null check (owner_quorum_id ~ '^[A-Za-z0-9_-]{1,128}$'),
  address text not null check (address ~ '^0x[0-9a-f]{40}$' and address !~ '^0x0{40}$'),
  expected_policy_ids text[] not null default '{}',
  state text not null default 'pending' check (state in ('pending','verified','revoked')),
  environment text not null default 'development' check (environment='development'),
  verified_at timestamptz,
  revoked_at timestamptz,
  check ((state='verified' and verified_at is not null and revoked_at is null) or
         (state='pending' and verified_at is null and revoked_at is null) or
         (state='revoked' and revoked_at is not null)),
  unique (app_id, wallet_id),
  unique (app_id, address),
  unique (app_id, principal_id)
);
create index privy_dev_verified_bindings_subject_idx
  on public.privy_dev_verified_bindings (app_id,supabase_subject,principal_id);
alter table public.privy_dev_verified_bindings enable row level security;
revoke all on public.privy_dev_verified_bindings from public,anon,authenticated,service_role;
-- No grant to insert or update: independent administrator adjudication is required.
-- This RPC is evidence-only and cannot create, verify, revoke, sign or fund.
create function public.read_verified_privy_development_bindings(
  p_principal uuid, p_subject uuid, p_app_id text
) returns table (
  "environment" text, "state" text, "principalId" text, "supabaseSubject" text,
  "appId" text, "privyUserId" text, "walletId" text, "ownerQuorumId" text,
  "address" text, "expectedPolicyIds" text[]
) language sql stable security definer set search_path='' as $$
  select b.environment,b.state,b.principal_id::text,b.supabase_subject::text,
         b.app_id,b.privy_user_id,b.wallet_id,b.owner_quorum_id,b.address,b.expected_policy_ids
  from public.privy_dev_verified_bindings b
  join public.identity_principals p on p.id=b.principal_id and p.status='ACTIVE'
  join public.identity_provider_subjects s on s.principal_id=p.id
     and s.provider='SUPABASE_AUTH' and s.status='ACTIVE'
     and s.provider_subject=b.supabase_subject::text
  join auth.users u on u.id=b.supabase_subject
  where b.principal_id=p_principal and b.supabase_subject=p_subject
    and b.app_id=p_app_id and b.state='verified' and b.revoked_at is null;
$$;
revoke all on function public.read_verified_privy_development_bindings(uuid,uuid,text)
  from public,anon,authenticated,service_role;
grant execute on function public.read_verified_privy_development_bindings(uuid,uuid,text) to service_role;
commit;
