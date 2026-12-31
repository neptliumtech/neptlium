-- NPT-PRIVY-SEC-002: review candidate, NOT a production migration.
-- Personal only; Base Sepolia; private schema; no financial or signing authority.
-- Apply only in a disposable database after replaying identity migrations.
create schema npt_privy_personal;
revoke all on schema npt_privy_personal from public, anon, authenticated, service_role;
grant usage on schema npt_privy_personal to service_role;

-- Full context must be assembled by the trusted backend after independent approval
-- and fresh provider observation. No browser or MCP receives database credentials.
create function npt_privy_personal.valid_context(c jsonb) returns boolean
language sql immutable security invoker set search_path = pg_catalog as $$
  select coalesce(
    jsonb_typeof(c) = 'object'
    and c ?& array['domain','environment','chain_id','app_id','privy_user_id','wallet_id',
      'owner_quorum_id','address','policy_digest','approval_digest','evidence_digest']
    and c - array['domain','environment','chain_id','app_id','privy_user_id','wallet_id',
      'owner_quorum_id','address','policy_digest','approval_digest','evidence_digest'] = '{}'::jsonb
    and c->>'domain' = 'personal' and c->>'environment' = 'development'
    and c->'chain_id' = '84532'::jsonb
    and c->>'app_id' ~ '^[A-Za-z0-9_-]{1,128}$'
    and c->>'privy_user_id' ~ '^did:privy:[A-Za-z0-9_-]{1,128}$'
    and c->>'wallet_id' ~ '^[A-Za-z0-9_-]{1,128}$'
    and c->>'owner_quorum_id' ~ '^[A-Za-z0-9_-]{1,128}$'
    and c->>'address' ~ '^0x[0-9a-f]{40}$'
    and c->>'address' <> '0x' || repeat('0',40)
    and c->>'policy_digest' ~ '^[a-f0-9]{64}$'
    and c->>'approval_digest' ~ '^[a-f0-9]{64}$'
    and c->>'evidence_digest' ~ '^[a-f0-9]{64}$'
    and not exists (select 1 from jsonb_each(c) e where e.key <> 'chain_id' and jsonb_typeof(e.value) <> 'string'), false)
$$;
create function npt_privy_personal.active_identity(p uuid, s uuid) returns boolean
language sql stable security invoker set search_path = pg_catalog as $$
  select exists (
    select 1 from public.identity_principals i
    join public.identity_provider_subjects x on x.principal_id=i.id
    where i.id=p and i.status='ACTIVE'
      and x.provider='SUPABASE_AUTH' and x.provider_subject=s::text
      and x.status='ACTIVE' and x.revoked_at is null)
$$;

create table npt_privy_personal.challenges (
  id text primary key check (id ~ '^[a-f0-9]{48}$'),
  principal_id uuid not null references public.identity_principals(id) on delete restrict,
  subject_id uuid not null,
  context jsonb not null check (npt_privy_personal.valid_context(context)),
  nonce text not null check (nonce ~ '^[a-f0-9]{64}$'),
  issued_at timestamptz not null,
  expires_at timestamptz not null check (expires_at = issued_at + interval '5 minutes'),
  consumed_at timestamptz check (consumed_at >= issued_at)
);
create table npt_privy_personal.bindings (
  id uuid primary key default gen_random_uuid(),
  challenge_id text not null unique references npt_privy_personal.challenges(id) on delete restrict,
  principal_id uuid not null references public.identity_principals(id) on delete restrict,
  subject_id uuid not null,
  context jsonb not null check (npt_privy_personal.valid_context(context)),
  proof_digest text not null check (proof_digest ~ '^[a-f0-9]{64}$'),
  verified_at timestamptz not null,
  revoked_at timestamptz check (revoked_at >= verified_at)
);
-- No silent wallet reassignment, even following revocation.
create unique index personal_wallet_provider_unique on npt_privy_personal.bindings
  ((context->>'app_id'), (context->>'wallet_id'));
create unique index personal_wallet_address_unique on npt_privy_personal.bindings ((context->>'address'));
create index personal_wallet_principal_idx on npt_privy_personal.bindings (principal_id);
create table npt_privy_personal.events (
  id uuid primary key default gen_random_uuid(),
  principal_id uuid not null references public.identity_principals(id) on delete restrict,
  challenge_id text not null references npt_privy_personal.challenges(id) on delete restrict,
  operation text not null check (operation in ('ISSUED','BOUND','CONFLICT','REVOKED')),
  occurred_at timestamptz not null default clock_timestamp()
);

alter table npt_privy_personal.challenges enable row level security;
alter table npt_privy_personal.bindings enable row level security;
alter table npt_privy_personal.events enable row level security;
revoke all on all tables in schema npt_privy_personal from public, anon, authenticated, service_role;
-- SECURITY INVOKER: trusted service boundary only; scoped column writes.
-- The existing service_role is privileged and must never be given to customers.
grant select on all tables in schema npt_privy_personal to service_role;
grant insert on npt_privy_personal.challenges, npt_privy_personal.bindings, npt_privy_personal.events to service_role;
grant update(consumed_at) on npt_privy_personal.challenges to service_role;
grant update(revoked_at) on npt_privy_personal.bindings to service_role;

create function npt_privy_personal.issue(
  p_id text, p_principal uuid, p_subject uuid, p_context jsonb, p_nonce text,
  p_observed_at timestamptz
) returns jsonb language plpgsql security invoker set search_path = pg_catalog as $$
declare t timestamptz := clock_timestamp(); result jsonb;
begin
  if not npt_privy_personal.active_identity(p_principal,p_subject)
    or not npt_privy_personal.valid_context(p_context)
    or p_observed_at is null or p_observed_at < t-interval '60 seconds' or p_observed_at > t
  then raise exception 'ownership issuance denied' using errcode='42501'; end if;
  insert into npt_privy_personal.challenges(id,principal_id,subject_id,context,nonce,issued_at,expires_at)
    values(p_id,p_principal,p_subject,p_context,p_nonce,t,t+interval '5 minutes')
    returning to_jsonb(challenges) into result;
  insert into npt_privy_personal.events(principal_id,challenge_id,operation) values(p_principal,p_id,'ISSUED');
  return result;
end $$;

-- Requires a direct trusted database transaction at SERIALIZABLE isolation.
-- The service must FIRST verify the signed exact challenge and independently
-- re-read current Privy wallet, owner quorum, and approved policy contents.
-- The database consumes one challenge, pins all context and commits the binding
-- with its event. It never receives raw signatures or signing credentials.
create function npt_privy_personal.consume(
  p_id text,p_principal uuid,p_subject uuid,p_context jsonb,p_nonce text,
  p_issued_at timestamptz,p_expires_at timestamptz,p_proof_digest text,p_observed_at timestamptz
) returns text language plpgsql security invoker set search_path = pg_catalog as $$
declare c npt_privy_personal.challenges%rowtype; t timestamptz; inserted uuid;
begin
  if current_setting('transaction_isolation') <> 'serializable' then
    raise exception 'serializable transaction required' using errcode='25000';
  end if;
  if not npt_privy_personal.active_identity(p_principal,p_subject) then return 'INACTIVE'; end if;
  select * into c from npt_privy_personal.challenges where id=p_id and principal_id=p_principal and subject_id=p_subject for update;
  if not found then return 'CONFLICT'; end if;
  if c.consumed_at is not null then return 'CONSUMED'; end if;
  t := clock_timestamp();
  if t < c.issued_at or t >= c.expires_at then return 'EXPIRED'; end if;
  if c.context is distinct from p_context or c.nonce is distinct from p_nonce
    or c.issued_at is distinct from p_issued_at or c.expires_at is distinct from p_expires_at
    or p_proof_digest is null or p_proof_digest !~ '^[a-f0-9]{64}$'
    or p_observed_at is null or p_observed_at < t-interval '60 seconds' or p_observed_at > t
  then return 'CONFLICT'; end if;
  update npt_privy_personal.challenges set consumed_at=t where id=p_id;
  insert into npt_privy_personal.bindings(challenge_id,principal_id,subject_id,context,proof_digest,verified_at)
    values(p_id,p_principal,p_subject,p_context,p_proof_digest,t)
    on conflict do nothing returning id into inserted;
  insert into npt_privy_personal.events(principal_id,challenge_id,operation)
    values(p_principal,p_id,case when inserted is null then 'CONFLICT' else 'BOUND' end);
  return case when inserted is null then 'CONFLICT' else 'BOUND' end;
end $$;

-- Read-only historical attribution, never current policy/financial authority.
create function npt_privy_personal.inspect(p_principal uuid,p_subject uuid,p_binding uuid)
returns table(binding_id uuid,context jsonb,verified_at timestamptz,financial_authority boolean)
language sql stable security invoker set search_path = pg_catalog as $$
  select b.id,b.context,b.verified_at,false from npt_privy_personal.bindings b
    where b.id=p_binding and b.principal_id=p_principal and b.subject_id=p_subject
    and b.revoked_at is null and npt_privy_personal.active_identity(p_principal,p_subject)
$$;
create function npt_privy_personal.revoke_binding(p_principal uuid,p_subject uuid,p_binding uuid)
returns boolean language plpgsql security invoker set search_path = pg_catalog as $$
declare c text;
begin
  if not npt_privy_personal.active_identity(p_principal,p_subject) then return false; end if;
  update npt_privy_personal.bindings set revoked_at=clock_timestamp()
    where id=p_binding and principal_id=p_principal and subject_id=p_subject and revoked_at is null
    returning challenge_id into c;
  if not found then return false; end if;
  insert into npt_privy_personal.events(principal_id,challenge_id,operation) values(p_principal,c,'REVOKED');
  return true;
end $$;

revoke all on all functions in schema npt_privy_personal from public, anon, authenticated, service_role;
grant execute on all functions in schema npt_privy_personal to service_role;
