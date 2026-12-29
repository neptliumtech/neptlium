import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const read = name => readFileSync(new URL('../../docs/financial/'+name, import.meta.url), 'utf8').replace(/--.*$/gm,'');
const journal = read('ledger-integrity-candidate.sql');
const reserve = read('reservation-serialization-candidate.sql');
test('journal conservation includes normalized network', () => {
  assert.match(journal, /for v_asset, v_network in select distinct/);
  assert.match(journal, /where value->>'asset' = v_asset and coalesce\(value->>'network', ''\) = v_network/);
});
test('full reversal uniqueness is enforced by an index', () => {
  assert.match(journal, /create unique index ledger_journals_single_full_reversal on public\.ledger_journals\(reversal_of\) where reversal_of is not null/);
});
test('account acquisition precedes balance evaluation and posting', () => {
  const positions = ['v_available_account := public.ensure_canonical_ledger_account','v_available := public.canonical_liability_balance','if v_available < v_transfer.amount_atomic','v_journal := public.post_balanced_journal'].map(s=>reserve.indexOf(s));
  assert.ok(positions.every((p,i)=>p>=0 && (i===0 || p>positions[i-1])));
  assert.match(reserve,/v_existing.idempotency_key is distinct from p_idempotency_key/);
  assert.match(reserve,/perform public.record_transfer_execution_event/);
});
test('candidate RPCs remain server-only', () => {
  for (const [sql,fn] of [[journal,'post_balanced_journal(uuid,text,uuid,text,uuid,jsonb)'],[reserve,'reserve_transfer_capital(uuid,text,text)']]) {
    assert.ok(sql.includes('revoke all on function public.'+fn+' from public, anon, authenticated;'));
    assert.ok(sql.includes('grant execute on function public.'+fn+' to service_role;'));
    assert.doesNotMatch(sql,/grant[^;]*\b(?:anon|authenticated)\b/i);
  }
});
