-- TEST-only, non-authorizing evidence. Deliberately outside canonical migrations.
-- No provisioning, signing, deposit-route, funding, balance or ledger authority.
begin;

create table public.customer_wallet_test_challenges (
  id text primary key check (id ~ '^[a-f0-9]{48}$'),
  principal_id uuid not null references public.identity_principals(id) on delete restrict,
  provider text not null check (provider ~ '^[A-Za-z0-9:_-]{1,255}$'),
  provider_wallet_id text not null check (provider_wallet_id ~ '^[A-Za-z0-9:_-]{1,255}$'),
  address text not null check (address ~ '^0x[0-9a-f]{40}$' and address !~ '^0x0{40}$'),
  chain_id integer not null check (chain_id = 84532),
  environment text not null check (environment = 'TEST'),
  subject_digest text not null check (subject_digest ~ '^[a-f0-9]{64}$'),
  nonce text not null unique check (nonce ~ '^[a-f0-9]{64}$'),
  issued_at timestamptz not null check (isfinite(issued_at) and issued_at = date_trunc('milliseconds',issued_at)),
  expires_at timestamptz not null check (isfinite(expires_at) and expires_at = issued_at + interval '5 minutes'),
  consumed_at timestamptz check (consumed_at >= issued_at and consumed_at < expires_at)
);

create table public.customer_wallet_test_ownership_proofs (
  challenge_id text primary key references public.customer_wallet_test_challenges(id) on delete restrict,
  principal_id uuid not null references public.identity_principals(id) on delete restrict,
  provider text not null,
  provider_wallet_id text not null,
  address text not null,
  chain_id integer not null check (chain_id = 84532),
  environment text not null check (environment = 'TEST'),
  subject_digest text not null check (subject_digest ~ '^[a-f0-9]{64}$'),
  proof_digest text not null check (proof_digest ~ '^[a-f0-9]{64}$'),
  verified_at timestamptz not null,
  unique (environment,chain_id,address),
  unique (environment,provider,provider_wallet_id)
);

alter table public.customer_wallet_test_challenges enable row level security;
alter table public.customer_wallet_test_ownership_proofs enable row level security;
revoke all on public.customer_wallet_test_challenges,public.customer_wallet_test_ownership_proofs
  from public,anon,authenticated,service_role;

-- Store the exact challenge minted by the trusted API. Lock the current mapping
-- and principal; do not rely on a browser-supplied principal or subject digest.
create function public.issue_customer_wallet_test_challenge(
  p_id text,p_principal uuid,p_provider text,p_wallet text,p_address text,p_chain integer,
  p_environment text,p_subject_digest text,p_nonce text,p_issued timestamptz,p_expires timestamptz
) returns void language plpgsql security definer set search_path='' as $$
declare v_now timestamptz;
begin
  perform 1 from public.identity_principals p
    join public.identity_provider_subjects s on s.principal_id=p.id
    -- Compare the native UUID key. Only canonical lowercase Supabase UUID
    -- subjects can match; malformed/noncanonical mappings remain inactive.
    join auth.users u on u.id=case
      when s.provider_subject collate pg_catalog."C" ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then s.provider_subject::uuid else null::uuid end
    where p.id=p_principal and p.status='ACTIVE' and s.status='ACTIVE'
      and s.provider='SUPABASE_AUTH'
      and pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(s.provider_subject,'UTF8')),'hex')=p_subject_digest
    for share of p,s,u;
  if not found then raise exception 'test wallet identity unavailable'; end if;
  v_now := clock_timestamp();
  if p_issued is null or p_expires is null or p_issued>v_now or p_expires<=v_now then
    raise exception 'test wallet challenge time invalid';
  end if;
  insert into public.customer_wallet_test_challenges
    (id,principal_id,provider,provider_wallet_id,address,chain_id,environment,subject_digest,nonce,issued_at,expires_at)
    values(p_id,p_principal,p_provider,p_wallet,p_address,p_chain,p_environment,p_subject_digest,p_nonce,p_issued,p_expires);
  -- A unique index can wait on a competing insert that later rolls back.
  v_now := clock_timestamp();
  if v_now < p_issued or v_now >= p_expires then
    raise exception 'test wallet challenge expired during issuance';
  end if;
end; $$;

-- Internal service-only retrieval. No grants to customers. The owning API
-- must compare all fields against the authenticated principal and fresh provider evidence.
create function public.find_customer_wallet_test_challenge(p_id text)
returns setof public.customer_wallet_test_challenges
language sql stable security definer set search_path='' as $$
  select c.* from public.customer_wallet_test_challenges c where c.id=p_id;
$$;

-- The server MUST verify the EIP-191 signature and fresh customer-controlled
-- provider evidence before invoking this RPC. The digest is evidence, not an
-- independent signature verification or a deposit destination authorization.
create function public.consume_customer_wallet_test_challenge(
  p_id text,p_principal uuid,p_provider text,p_wallet text,p_address text,p_chain integer,
  p_environment text,p_subject_digest text,p_nonce text,p_issued timestamptz,p_expires timestamptz,
  p_authenticated_subject text,p_proof_digest text
) returns text language plpgsql security definer set search_path='' as $$
declare c public.customer_wallet_test_challenges; v_now timestamptz; v_inserted text;
begin
  select * into c from public.customer_wallet_test_challenges where id=p_id for update;
  if not found then return 'CONFLICT'; end if;
  if row(c.principal_id,c.provider,c.provider_wallet_id,c.address,c.chain_id,c.environment,
         c.subject_digest,c.nonce,c.issued_at,c.expires_at) is distinct from
     row(p_principal,p_provider,p_wallet,p_address,p_chain,p_environment,
         p_subject_digest,p_nonce,p_issued,p_expires) then return 'CONFLICT'; end if;
  if p_proof_digest is null or p_proof_digest !~ '^[a-f0-9]{64}$' then return 'CONFLICT'; end if;
  if p_authenticated_subject is null or
    pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_authenticated_subject,'UTF8')),'hex')
      is distinct from c.subject_digest then return 'INACTIVE'; end if;
  perform 1 from public.identity_principals p
    join public.identity_provider_subjects s on s.principal_id=p.id
    join auth.users u on u.id=case
      when s.provider_subject collate pg_catalog."C" ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then s.provider_subject::uuid else null::uuid end
    where p.id=c.principal_id and p.status='ACTIVE' and s.status='ACTIVE'
      and s.provider='SUPABASE_AUTH' and s.provider_subject=p_authenticated_subject
    for share of p,s,u;
  if not found then return 'INACTIVE'; end if;
  if c.consumed_at is not null then return 'CONSUMED'; end if;
  v_now := clock_timestamp();
  if v_now<c.issued_at or v_now>=c.expires_at then return 'EXPIRED'; end if;
  insert into public.customer_wallet_test_ownership_proofs
    (challenge_id,principal_id,provider,provider_wallet_id,address,chain_id,environment,subject_digest,proof_digest,verified_at)
    values(c.id,c.principal_id,c.provider,c.provider_wallet_id,c.address,c.chain_id,c.environment,c.subject_digest,p_proof_digest,v_now)
    on conflict do nothing returning challenge_id into v_inserted;
  if v_inserted is null then return 'CONFLICT'; end if;
  -- A uniqueness check can wait for a concurrent transaction. Recheck expiry
  -- after that wait. Raising rolls back the tentative proof and leaves no grant.
  v_now := clock_timestamp();
  if v_now>=c.expires_at or v_now<c.issued_at then
    raise exception 'test wallet challenge expired during consumption';
  end if;
  update public.customer_wallet_test_challenges set consumed_at=v_now where id=c.id;
  return 'BOUND';
end; $$;

revoke all on function
  public.issue_customer_wallet_test_challenge(text,uuid,text,text,text,integer,text,text,text,timestamptz,timestamptz),
  public.find_customer_wallet_test_challenge(text),
  public.consume_customer_wallet_test_challenge(text,uuid,text,text,text,integer,text,text,text,timestamptz,timestamptz,text,text)
  from public,anon,authenticated,service_role;
grant execute on function
  public.issue_customer_wallet_test_challenge(text,uuid,text,text,text,integer,text,text,text,timestamptz,timestamptz),
  public.find_customer_wallet_test_challenge(text),
  public.consume_customer_wallet_test_challenge(text,uuid,text,text,text,integer,text,text,text,timestamptz,timestamptz,text,text)
  to service_role;

commit;
