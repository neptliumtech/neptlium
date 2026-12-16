-- TEST evidence only; never used as authority to post ledger entries.
begin;
create table public.stripe_onramp_test_event_inbox (
  event_id text primary key check (event_id ~ '^evt_[A-Za-z0-9_]{1,196}$'),
  session_id text not null check (session_id ~ '^cos_[A-Za-z0-9_]{1,196}$'),
  provider_status text not null check (provider_status in ('initialized','requires_payment','fulfillment_processing','fulfillment_complete','rejected')),
  event_created bigint not null check (event_created >= 0),
  payload_digest text not null check (payload_digest ~ '^[a-f0-9]{64}$'),
  received_at timestamptz not null default now()
);
alter table public.stripe_onramp_test_event_inbox enable row level security;
revoke all on public.stripe_onramp_test_event_inbox from public, anon, authenticated, service_role;
grant select on public.stripe_onramp_test_event_inbox to service_role;

-- A narrow definer function appends once, atomically. No update/delete authority.
create function public.record_stripe_onramp_test_event(
  p_event_id text, p_session_id text, p_status text, p_event_created bigint, p_payload_digest text
) returns text language plpgsql security definer set search_path = '' as $$
declare existing public.stripe_onramp_test_event_inbox%rowtype;
begin
  insert into public.stripe_onramp_test_event_inbox
    (event_id, session_id, provider_status, event_created, payload_digest)
  values (p_event_id, p_session_id, p_status, p_event_created, p_payload_digest)
  on conflict (event_id) do nothing;
  if found then return 'inserted'; end if;
  select * into strict existing from public.stripe_onramp_test_event_inbox where event_id = p_event_id;
  if existing.session_id is distinct from p_session_id
    or existing.provider_status is distinct from p_status
    or existing.event_created is distinct from p_event_created
    or existing.payload_digest is distinct from p_payload_digest then
    raise exception 'Onramp event identity conflict' using errcode = '23505';
  end if;
  return 'duplicate';
end;
$$;
revoke all on function public.record_stripe_onramp_test_event(text,text,text,bigint,text) from public, anon, authenticated, service_role;
grant execute on function public.record_stripe_onramp_test_event(text,text,text,bigint,text) to service_role;
commit;
