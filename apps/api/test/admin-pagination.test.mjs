import test from 'node:test';
import assert from 'node:assert/strict';
import { SupabaseAdminRepository } from '../dist/admin-repository.js';

function repository(contentRange, rows = []) {
  return new SupabaseAdminRepository('https://synthetic.invalid', 'sb_secret_synthetic_fixture', async (url) => {
    if (url.includes('/profiles?')) return new Response('[]', { status: 200 });
    return new Response(JSON.stringify(rows), {
      status: 200, headers: contentRange === undefined ? {} : { 'content-range': contentRange },
    });
  });
}

const query = () => new URLSearchParams({ page: '0' });
const unavailable = (err) => err.status === 503 && err.code === 'admin_data_unavailable';

test('a known empty approvals queue retains exact zero', async () => {
  const result = await repository('*/0').listCanonicalWithdrawals(query(), true);
  assert.deepEqual(result, { rows: [], total: 0 });
});

test('a valid exact total survives empty pages', async () => {
  const result = await repository('*/42').listAllocations(new URLSearchParams({ page: '1' }));
  assert.deepEqual(result, { rows: [], total: 42 });
});

test('a valid ranged response preserves rows and exact total', async () => {
  const result = await repository('0-0/42', [{ id: 'fixture', profile_id: 'fixture-profile' }]).listAllocations(query());
  assert.equal(result.total, 42);
  assert.equal(result.rows.length, 1);
});

for (const [name, range] of [
  ['missing', undefined], ['unknown', '0-0/*'], ['malformed', 'garbage'],
  ['invalid negative', '*/-1'], ['unsafe integer', '*/9007199254740993'],
]) {
  test('approval totals fail closed with ' + name + ' content-range', async () => {
    const repo = repository(range);
    await assert.rejects(() => repo.listCanonicalWithdrawals(query(), true), unavailable);
    await assert.rejects(() => repo.listAllocations(query()), unavailable);
  });
}

test('a total smaller than the returned rows fails closed', async () => {
  await assert.rejects(
    () => repository('0-0/0', [{ id: 'fixture', profile_id: 'fixture-profile' }]).listAllocations(query()),
    unavailable,
  );
});
