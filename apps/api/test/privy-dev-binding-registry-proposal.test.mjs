import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('../../../supabase/dev-migrations/20261222120000_privy_dev_binding_registry_proposal.sql', import.meta.url), 'utf8');

test('Privy Dev registry never enters canonical migration stream', () => {
  assert.match(sql, /environment='development'/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on public\.privy_dev_verified_bindings from public,anon,authenticated,service_role/);
});
test('only service role can execute read-only scoped binding RPC', () => {
  assert.match(sql, /read_verified_privy_development_bindings\(uuid,uuid,text\) to service_role/);
  assert.match(sql, /b\.principal_id=p_principal and b\.supabase_subject=p_subject/);
  assert.match(sql, /b\.app_id=p_app_id and b\.state='verified' and b\.revoked_at is null/);
  assert.doesNotMatch(sql, /grant (insert|update|delete) on public\.privy_dev_verified_bindings/i);
});
test('binding registry enforces unique wallet, address and principal', () => {
  for (const fragment of ['unique (app_id, wallet_id)', 'unique (app_id, address)', 'unique (app_id, principal_id)']) {
    assert.ok(sql.includes(fragment));
  }
});
