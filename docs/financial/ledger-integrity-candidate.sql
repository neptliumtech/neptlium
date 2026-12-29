-- REVIEW CANDIDATE ONLY. Not an active migration. Do not execute on hosted databases.
-- Requires current function parity, reversal policy approval and isolated regression.
begin;
create or replace function public.post_balanced_journal(
  p_owner_id uuid,
  p_source_type text,
  p_source_id uuid,
  p_request_id text,
  p_reversal_of uuid,
  p_postings jsonb
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_journal_id uuid;
  v_asset text;
  v_network text;
  v_debits numeric;
  v_credits numeric;
  v_invalid_count integer;
begin
  if p_owner_id is null or p_source_type is null or length(trim(p_source_type)) = 0 or p_request_id is null then
    raise exception 'journal identity is incomplete';
  end if;
  if jsonb_typeof(p_postings) <> 'array' or jsonb_array_length(p_postings) < 2 then
    raise exception 'balanced journal requires at least two postings';
  end if;
  select count(*) into v_invalid_count
  from jsonb_array_elements(p_postings) p
  left join public.ledger_accounts a on a.id = (p.value->>'account_id')::uuid
  where a.id is null
     or (a.owner_id is distinct from p_owner_id
         and not (a.owner_id is null and a.account_class = 'asset' and a.account_code like 'treasury:%'))
     or a.asset is distinct from p.value->>'asset'
     or coalesce(a.network, '') is distinct from coalesce(p.value->>'network', '')
     or p.value->>'direction' not in ('debit','credit')
     or (p.value->>'amount_atomic')::numeric <= 0;
  if v_invalid_count <> 0 then
    raise exception 'invalid ledger account, ownership, asset, network, direction or amount';
  end if;
  for v_asset, v_network in select distinct value->>'asset', coalesce(value->>'network', '') from jsonb_array_elements(p_postings)
  loop
    select
      coalesce(sum(case when value->>'direction' = 'debit' then (value->>'amount_atomic')::numeric else 0 end),0),
      coalesce(sum(case when value->>'direction' = 'credit' then (value->>'amount_atomic')::numeric else 0 end),0)
    into v_debits, v_credits
    from jsonb_array_elements(p_postings)
    where value->>'asset' = v_asset and coalesce(value->>'network', '') = v_network;
    if v_debits <> v_credits then raise exception 'unbalanced journal for asset % network %', v_asset, v_network; end if;
  end loop;
  if p_reversal_of is not null and not exists (
    select 1 from public.ledger_journals where id = p_reversal_of and owner_id = p_owner_id
  ) then raise exception 'reversal journal does not belong to owner'; end if;
  insert into public.ledger_journals(owner_id, source_type, source_id, reversal_of, request_id)
  values (p_owner_id, p_source_type, p_source_id, p_reversal_of, p_request_id)
  returning id into v_journal_id;
  insert into public.ledger_postings(journal_id, account_id, direction, amount_atomic, asset)
  select v_journal_id, (value->>'account_id')::uuid, value->>'direction',
         (value->>'amount_atomic')::numeric, value->>'asset'
  from jsonb_array_elements(p_postings);
  return v_journal_id;
end;
$$;

create unique index ledger_journals_single_full_reversal on public.ledger_journals(reversal_of) where reversal_of is not null;

revoke all on function public.post_balanced_journal(uuid,text,uuid,text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.post_balanced_journal(uuid,text,uuid,text,uuid,jsonb) to service_role;
commit;
