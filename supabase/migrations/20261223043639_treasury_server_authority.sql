-- Server prepares immutable arguments. Only the original authenticated principal
-- can redeem them. No JWT, signature or provider key is persisted.
create table public.treasury_command_tickets (
  id uuid primary key default gen_random_uuid(),
  operation text not null,
  arguments jsonb not null,
  expires_at timestamptz not null default clock_timestamp() + interval '30 seconds'
);
alter table public.treasury_command_tickets enable row level security;
revoke all on public.treasury_command_tickets from public, anon, authenticated, service_role;
create index treasury_command_expiry on public.treasury_command_tickets(expires_at);

revoke all on function public.create_treasury_destination_candidate(uuid,text,text,text,text,text,text,text,text,text,text) from public, anon, authenticated, service_role;
revoke all on function public.issue_treasury_destination_challenge(uuid,uuid,text,text,text) from public, anon, authenticated, service_role;
revoke all on function public.consume_treasury_destination_challenge(uuid,uuid,uuid,text,text,text,text,text,text,text) from public, anon, authenticated, service_role;
revoke all on function public.transition_treasury_destination(uuid,uuid,text,text,text,text) from public, anon, authenticated, service_role;
revoke all on function public.record_treasury_destination_verification_failure(uuid,uuid,uuid,text,text,text,text) from public, anon, authenticated, service_role;

-- Reconstruct the exact signed bytes under the destination lock. Challenges
-- issued before this version must expire and be issued again.
create function public.treasury_ownership_message(
  v_destination public.treasury_destinations, p_actor_id uuid, v_id uuid,
  v_nonce text, v_issued_at timestamptz, v_expires_at timestamptz
) returns text language sql stable strict set search_path = pg_catalog, pg_temp
as $$
  select concat_ws(E'\n',
    'Neptlium Treasury Ownership Verification',
    'purpose: NEPTLIUM_TREASURY_OWNERSHIP_VERIFICATION',
    'principal_id: ' || p_actor_id,
    'challenge_id: ' || v_id,
    'destination_id: ' || v_destination.id,
    'address: ' || v_destination.normalized_address,
    'network: ' || v_destination.network,
    'network_identifier: ' || v_destination.network_identifier,
    'environment: ' || upper(v_destination.environment::text),
    'nonce: ' || v_nonce,
    'issued_at: ' || to_char(v_issued_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'expires_at: ' || to_char(v_expires_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  );
$$;
revoke all on function public.treasury_ownership_message(public.treasury_destinations,uuid,uuid,text,timestamptz,timestamptz)
  from public, anon, authenticated, service_role;

create or replace function public.issue_treasury_destination_challenge(
  p_destination_id uuid, p_actor_id uuid, p_request_id text, p_idempotency_key text,
  p_request_digest text
) returns public.treasury_destination_challenges
language plpgsql security definer set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_destination public.treasury_destinations%rowtype;
  v_challenge public.treasury_destination_challenges%rowtype;
  v_id uuid := gen_random_uuid();
  v_nonce text;
  v_message text;
  v_issued_at timestamptz;
  v_expires_at timestamptz;
begin
  perform public.assert_treasury_super_admin(p_actor_id);
  perform pg_advisory_xact_lock(hashtextextended('treasury:challenge:' || p_destination_id || ':' || p_idempotency_key, 0));
  select * into v_challenge from public.treasury_destination_challenges
   where treasury_destination_id = p_destination_id and purpose = 'NEPTLIUM_TREASURY_OWNERSHIP_VERIFICATION'
     and idempotency_key = p_idempotency_key;
  if found then
    if v_challenge.created_by is distinct from p_actor_id or v_challenge.request_digest is distinct from p_request_digest then raise exception 'idempotency conflict'; end if;
    select * into strict v_destination from public.treasury_destinations where id = p_destination_id;
    if v_challenge.message is distinct from public.treasury_ownership_message(
         v_destination, p_actor_id, v_challenge.id, v_challenge.nonce,
         v_challenge.issued_at, v_challenge.expires_at)
       or v_challenge.expires_at <= clock_timestamp() or v_challenge.consumed_at is not null then
      raise exception 'treasury_challenge_reissue_required';
    end if;
    return v_challenge;
  end if;
  select * into strict v_destination from public.treasury_destinations where id = p_destination_id for update;
  if v_destination.custody_model <> 'self_custody' or v_destination.status <> 'inactive' or v_destination.verification_state <> 'pending_verification' then raise exception 'treasury_challenge_not_applicable'; end if;
  update public.treasury_destination_challenges set consumed_at = now()
   where treasury_destination_id = p_destination_id and purpose = 'NEPTLIUM_TREASURY_OWNERSHIP_VERIFICATION'
     and consumed_at is null and expires_at <= now();
  v_nonce := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  v_issued_at := date_trunc('milliseconds', clock_timestamp());
  v_expires_at := v_issued_at + interval '5 minutes';
  v_message := public.treasury_ownership_message(
    v_destination, p_actor_id, v_id, v_nonce, v_issued_at, v_expires_at);
  insert into public.treasury_destination_challenges(
    id, treasury_destination_id, purpose, nonce, message, nonce_digest, message_digest,
    request_digest, issued_at, expires_at, created_by, idempotency_key
  ) values (
    v_id, p_destination_id, 'NEPTLIUM_TREASURY_OWNERSHIP_VERIFICATION', v_nonce, v_message,
    encode(extensions.digest(convert_to(v_nonce, 'UTF8'), 'sha256'), 'hex'),
    encode(extensions.digest(convert_to(v_message, 'UTF8'), 'sha256'), 'hex'),
    p_request_digest, v_issued_at, v_expires_at,
    p_actor_id, p_idempotency_key
  ) returning * into v_challenge;
  insert into public.treasury_destination_events(
    treasury_destination_id, actor_id, actor_type, operation, previous_status, new_status,
    previous_verification_state, new_verification_state, request_id, idempotency_key, metadata
  ) values (
    p_destination_id, p_actor_id, 'administrator', 'destination.challenge_issued', v_destination.status,
    v_destination.status, v_destination.verification_state, v_destination.verification_state,
    p_request_id, p_idempotency_key,
    jsonb_build_object('challenge_id', v_challenge.id, 'expires_at', v_expires_at, 'request_digest', p_request_digest)
  );
  return v_challenge;
end $$;

create or replace function public.consume_treasury_destination_challenge(
  p_challenge_id uuid, p_destination_id uuid, p_actor_id uuid, p_request_id text,
  p_idempotency_key text, p_request_digest text, p_nonce_digest text, p_message_digest text,
  p_verification_method text, p_evidence_digest text
) returns public.treasury_destinations
language plpgsql security definer set search_path = pg_catalog, public, pg_temp
as $$
declare v_before public.treasury_destinations%rowtype; v_after public.treasury_destinations%rowtype; v_event public.treasury_destination_events%rowtype; v_count integer;
begin
  perform public.assert_treasury_super_admin(p_actor_id);
  perform pg_advisory_xact_lock(hashtextextended('treasury:verify:' || p_destination_id || ':' || p_idempotency_key, 0));
  select * into v_event from public.treasury_destination_events
   where treasury_destination_id = p_destination_id and operation = 'destination.verification_succeeded'
     and idempotency_key = p_idempotency_key;
  if found then
    if v_event.actor_id is distinct from p_actor_id
       or v_event.metadata->>'challenge_id' is distinct from p_challenge_id::text
       or v_event.metadata->>'request_digest' is distinct from p_request_digest then raise exception 'idempotency conflict'; end if;
    if v_event.metadata->>'evidence_version' is null then
      raise exception 'treasury_legacy_verification_committed';
    end if;
    if v_event.metadata->>'evidence_digest' is distinct from p_evidence_digest then
      raise exception 'idempotency conflict';
    end if;
    select * into strict v_after from public.treasury_destinations where id = p_destination_id;
    return v_after;
  end if;
  select * into strict v_before from public.treasury_destinations where id = p_destination_id for update;
  if v_before.status <> 'inactive' or v_before.verification_state <> 'pending_verification'
     or p_verification_method is null or p_verification_method is distinct from
        (case v_before.address_format when 'evm' then 'EIP_191_PERSONAL_SIGN'
          when 'bitcoin' then 'BIP_322_SIMPLE' when 'solana' then 'ED25519_MESSAGE' end)
     or coalesce(p_evidence_digest, '') !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid ownership evidence';
  end if;
  update public.treasury_destination_challenges set consumed_at = clock_timestamp(), verification_attempts = verification_attempts + 1
   where id = p_challenge_id and treasury_destination_id = p_destination_id and consumed_at is null
     and created_by = p_actor_id
     and message = public.treasury_ownership_message(
       v_before, p_actor_id, p_challenge_id, nonce, issued_at, expires_at)
     and message_digest = encode(extensions.digest(convert_to(message, 'UTF8'), 'sha256'), 'hex')
     and nonce_digest = encode(extensions.digest(convert_to(nonce, 'UTF8'), 'sha256'), 'hex')
     and expires_at > clock_timestamp() and verification_attempts < 5
     and nonce_digest = p_nonce_digest and message_digest = p_message_digest;
  get diagnostics v_count = row_count;
  if v_count <> 1 then
    if exists (select from public.treasury_destination_challenges
      where id = p_challenge_id and expires_at <= clock_timestamp()) then
      raise exception 'treasury_challenge_expired';
    end if;
    raise exception 'challenge binding mismatch';
  end if;
  update public.treasury_destinations set
    verification_state = 'verified', verification_method = p_verification_method,
    verification_evidence_digest = p_evidence_digest, verified_at = now(), status = 'inactive'
   where id = p_destination_id and custody_model = 'self_custody' and status <> 'retired'
   returning * into strict v_after;
  insert into public.treasury_destination_events(
    treasury_destination_id, actor_id, actor_type, operation, previous_status, new_status,
    previous_verification_state, new_verification_state, request_id, idempotency_key, metadata
  ) values (
    p_destination_id, p_actor_id, 'administrator', 'destination.verification_succeeded',
    v_before.status, v_after.status, v_before.verification_state, v_after.verification_state,
    p_request_id, p_idempotency_key,
    jsonb_build_object('evidence_version', 2, 'challenge_id', p_challenge_id, 'evidence_digest', p_evidence_digest, 'request_digest', p_request_digest)
  );
  return v_after;
end $$;


create function public.stage_treasury_command(p_operation text, p_arguments jsonb)
returns uuid language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare ticket uuid;
begin
  if p_operation not in (
    'create_treasury_destination_candidate',
    'issue_treasury_destination_challenge',
    'consume_treasury_destination_challenge',
    'transition_treasury_destination',
    'record_treasury_destination_verification_failure'
  ) or coalesce(p_arguments->>'p_request_digest','') !~ '^[0-9a-f]{64}$'
    or coalesce(length(p_arguments->>'p_idempotency_key'),0) not between 8 and 128 then
    raise exception 'invalid treasury command';
  end if;
  delete from public.treasury_command_tickets where expires_at <= clock_timestamp();
  insert into public.treasury_command_tickets(operation, arguments)
    values (p_operation, p_arguments) returning id into ticket;
  return ticket;
end $$;
revoke all on function public.stage_treasury_command(text,jsonb) from public, anon, authenticated;
grant execute on function public.stage_treasury_command(text,jsonb) to service_role;

create function public.execute_treasury_command(p_ticket uuid)
returns jsonb language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c public.treasury_destination_challenges;
  d public.treasury_destinations;
  deadline timestamptz;
  op text;
  a jsonb;
  actor uuid;
  destination uuid;
  challenge uuid;
  result jsonb;
begin
  delete from public.treasury_command_tickets
    where id = p_ticket and expires_at > clock_timestamp()
    returning operation, arguments, expires_at into strict op, a, deadline;
  actor := (a->>'p_actor_id')::uuid;
  destination := (a->>'p_destination_id')::uuid;
  challenge := (a->>'p_challenge_id')::uuid;
  perform public.assert_treasury_super_admin(actor);
  if destination is not null then
    select * into d from public.treasury_destinations
      where id = destination and environment::text = a->>'p_environment' for update;
    if not found then raise exception 'destination environment mismatch'; end if;
    if exists (select from public.treasury_destination_events
      where treasury_destination_id = destination and idempotency_key = a->>'p_idempotency_key'
        and actor_id is distinct from actor) then raise exception 'idempotency conflict'; end if;
  end if;
  if challenge is not null then
    select * into c from public.treasury_destination_challenges
      where id = challenge and treasury_destination_id = destination and created_by = actor
        and message_digest = a->>'p_message_digest' and nonce_digest = a->>'p_nonce_digest'
        and expires_at = (a->>'p_expires_at')::timestamptz;
    if not found then raise exception 'challenge binding mismatch'; end if;
    -- The destination row lock serializes both verification outcomes.
    -- A key committed for one outcome cannot authorize the opposite outcome.
    if exists (select from public.treasury_destination_events e
      where e.treasury_destination_id = destination
        and e.idempotency_key = a->>'p_idempotency_key'
        and e.operation in ('destination.verification_succeeded', 'destination.verification_failed')
        and (e.operation is distinct from case op
          when 'consume_treasury_destination_challenge' then 'destination.verification_succeeded'
          when 'record_treasury_destination_verification_failure' then 'destination.verification_failed'
        end or e.metadata->>'challenge_id' is distinct from challenge::text
          or e.metadata->>'request_digest' is distinct from a->>'p_request_digest')) then
      raise exception 'idempotency conflict';
    end if;
    -- Allow only the corresponding operation's existing receipt to reach
    -- its idempotency check. Neither legacy proofs nor races can add attempts.
    if not exists (select from public.treasury_destination_events e
      where e.treasury_destination_id = destination and e.actor_id = actor
        and e.idempotency_key = a->>'p_idempotency_key'
        and e.metadata->>'challenge_id' = challenge::text
        and e.operation = case op
          when 'consume_treasury_destination_challenge' then 'destination.verification_succeeded'
          when 'record_treasury_destination_verification_failure' then 'destination.verification_failed'
        end) then
      if c.message is distinct from public.treasury_ownership_message(
        d, actor, c.id, c.nonce, c.issued_at, c.expires_at) then
        raise exception 'treasury_challenge_reissue_required';
      end if;
      if c.verification_attempts >= 5 and d.verification_state <> 'verified' then
        raise exception 'treasury_challenge_attempts_exceeded';
      end if;
      if c.consumed_at is not null then raise exception 'treasury_challenge_consumed'; end if;
      if c.expires_at <= clock_timestamp() then raise exception 'treasury_challenge_expired'; end if;
    end if;
  end if;
  if deadline <= clock_timestamp() then raise exception 'expired treasury ticket'; end if;
  case op
    when 'create_treasury_destination_candidate' then
      result := to_jsonb(public.create_treasury_destination_candidate(
        actor,
        a->>'p_request_id',
        a->>'p_idempotency_key',
        a->>'p_request_digest',
        a->>'p_asset',
        a->>'p_network',
        a->>'p_network_identifier',
        a->>'p_environment',
        a->>'p_address',
        a->>'p_normalized_address',
        a->>'p_address_format'));
    when 'issue_treasury_destination_challenge' then
      result := to_jsonb(public.issue_treasury_destination_challenge(
        destination,
        actor,
        a->>'p_request_id',
        a->>'p_idempotency_key',
        a->>'p_request_digest'));
    when 'consume_treasury_destination_challenge' then
      result := to_jsonb(public.consume_treasury_destination_challenge(
        challenge,
        destination,
        actor,
        a->>'p_request_id',
        a->>'p_idempotency_key',
        a->>'p_request_digest',
        a->>'p_nonce_digest',
        a->>'p_message_digest',
        a->>'p_verification_method',
        a->>'p_evidence_digest'));
    when 'transition_treasury_destination' then
      result := to_jsonb(public.transition_treasury_destination(
        destination,
        actor,
        a->>'p_request_id',
        a->>'p_idempotency_key',
        a->>'p_request_digest',
        a->>'p_operation'));
    when 'record_treasury_destination_verification_failure' then
      result := to_jsonb(public.record_treasury_destination_verification_failure(
        challenge,
        destination,
        actor,
        a->>'p_request_id',
        a->>'p_idempotency_key',
        a->>'p_request_digest',
        a->>'p_failure_code'));
    else raise exception 'unknown treasury command';
  end case;
  return result;
end $$;
revoke all on function public.execute_treasury_command(uuid) from public, anon, service_role;
grant execute on function public.execute_treasury_command(uuid) to authenticated;
