-- REVIEW ONLY. Disposable rehearsal, not hosted migration.
begin;
create or replace function public.ensure_canonical_ledger_account(
  p_owner_id uuid,
  p_account_code text,
  p_asset text,
  p_network text,
  p_account_class text
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_id uuid; v_class text;
begin
  if p_account_class is null or p_account_class not in ('asset','liability','equity','income','expense','contra') then
    raise exception 'invalid account class';
  end if;
  insert into public.ledger_accounts(owner_id, account_code, asset, network, account_class)
  values (p_owner_id, p_account_code, p_asset, p_network, p_account_class)
  on conflict (owner_id, account_code, asset, (coalesce(network, ''))) do nothing;
  select id, account_class into v_id, v_class
  from public.ledger_accounts
  where owner_id is not distinct from p_owner_id
    and account_code = p_account_code
    and asset = p_asset
    and coalesce(network, '') = coalesce(p_network, '')
  for update;
  if v_id is null or v_class is distinct from p_account_class then
    raise exception 'ledger account identity or class mismatch';
  end if;
  return v_id;
end;
$$;
revoke all on function public.ensure_canonical_ledger_account(uuid,text,text,text,text) from public, anon, authenticated;
grant execute on function public.ensure_canonical_ledger_account(uuid,text,text,text,text) to service_role;
commit;
