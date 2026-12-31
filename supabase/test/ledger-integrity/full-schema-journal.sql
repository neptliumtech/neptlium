\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','journal-rehearsal@example.invalid');
insert into public.ledger_accounts(id,owner_id,account_code,asset,network,account_class) values
('10000000-0000-4000-8000-000000000001','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','test:journal:available','USDC','ethereum','liability'),
('10000000-0000-4000-8000-000000000002','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','test:journal:reserved','USDC','ethereum','liability'),
('10000000-0000-4000-8000-000000000003','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','test:journal:reserved','USDC','base','liability');
do $$
declare
  owner uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  original uuid;
  postings jsonb := '[{"account_id":"10000000-0000-4000-8000-000000000001","direction":"debit","amount_atomic":"100","asset":"USDC","network":"ethereum"},{"account_id":"10000000-0000-4000-8000-000000000002","direction":"credit","amount_atomic":"100","asset":"USDC","network":"ethereum"}]';
  invalid jsonb;
  amount text;
  failed_constraint text;
begin
  begin
    perform public.post_balanced_journal(owner,'test',gen_random_uuid(),'test',null,null);
    raise exception 'FAIL: SQL NULL journal accepted';
  exception when raise_exception then
    if sqlerrm <> 'balanced journal requires at least two postings' then raise; end if;
  end;
  foreach amount in array array['1.5','NaN','Infinity','0','-1',repeat('9',79),null] loop
    invalid := replace(postings::text, '"100"', coalesce(to_jsonb(amount)::text,'null'))::jsonb;
    begin
      perform public.post_balanced_journal(owner,'test',gen_random_uuid(),'test',null,invalid);
      raise exception 'FAIL: invalid atomic amount accepted';
    exception when raise_exception then
      if sqlerrm not like 'invalid ledger account,%' then raise; end if;
    end;
  end loop;
  original := public.post_balanced_journal(owner,'test',gen_random_uuid(),'test',null,postings);
  invalid := jsonb_set(jsonb_set(postings,'{1,account_id}','"10000000-0000-4000-8000-000000000003"'),'{1,network}','"base"');
  begin
    perform public.post_balanced_journal(owner,'test',gen_random_uuid(),'test',null,invalid);
    raise exception 'FAIL: cross-network journal accepted';
  exception when raise_exception then
    if sqlerrm not like 'unbalanced journal for asset %' then raise; end if;
  end;
  begin
    perform public.post_balanced_journal(owner,'reversal',gen_random_uuid(),'test',original,postings);
    raise exception 'FAIL: non-inverse reversal accepted';
  exception when raise_exception then
    if sqlerrm <> 'reversal must invert original postings' then raise; end if;
  end;
  postings := jsonb_set(jsonb_set(postings,'{0,direction}','"credit"'),'{1,direction}','"debit"');
  perform public.post_balanced_journal(owner,'reversal',gen_random_uuid(),'test',original,postings);
  begin
    perform public.post_balanced_journal(owner,'reversal',gen_random_uuid(),'test',original,postings);
    raise exception 'FAIL: duplicate reversal accepted';
  exception when unique_violation then
    get stacked diagnostics failed_constraint = constraint_name;
    if failed_constraint is distinct from 'ledger_journals_single_full_reversal' then raise; end if;
    if not exists(select 1 from public.ledger_journals where reversal_of=original) then raise; end if;
  end;
  if (select count(*) from public.ledger_journals where owner_id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') <> 2 then raise exception 'FAIL: journal rollback'; end if;
  if (select count(*) from public.ledger_postings p join public.ledger_journals j on j.id=p.journal_id where j.owner_id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') <> 4 then raise exception 'FAIL: posting rollback'; end if;
  if has_function_privilege('authenticated','public.post_balanced_journal(uuid,text,uuid,text,uuid,jsonb)','EXECUTE') or has_function_privilege('anon','public.post_balanced_journal(uuid,text,uuid,text,uuid,jsonb)','EXECUTE') then raise exception 'FAIL: browser execution'; end if;
  raise notice 'PASS: journal conservation, reversal uniqueness, rollback and grants';
end $$;

rollback;

begin isolation level repeatable read;
do $$
begin
  perform public.reserve_transfer_capital(gen_random_uuid(),'test','isolation');
  raise exception 'FAIL: unsupported isolation accepted';
exception when sqlstate '25000' then
  if sqlerrm <> 'reservation requires read committed' then raise; end if;
end $$;
rollback;

begin isolation level serializable;
do $$
begin
  perform public.reserve_transfer_capital(gen_random_uuid(),'test','isolation');
  raise exception 'FAIL: unsupported isolation accepted';
exception when sqlstate '25000' then
  if sqlerrm <> 'reservation requires read committed' then raise; end if;
end $$;
rollback;
