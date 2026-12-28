import test from 'node:test';
import assert from 'node:assert/strict';
import { SupabaseAdminRepository } from '../dist/admin-repository.js';

function repository(contentRange, rows = [], opts = {}) {
  return new SupabaseAdminRepository('https://synthetic.invalid', 'sb_secret_synthetic_fixture', async (url) => {
    if (url.includes('/profiles?') && !url.includes('order=provisioned_at')) return new Response('[]', { status: 200 });
    return new Response(opts.body ?? JSON.stringify(rows), {
      status: opts.status ?? 200, headers: contentRange === undefined ? {} : { 'content-range': contentRange },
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


test('numeric range cannot claim a row in an empty zero-total result', async () => {
  await assert.rejects(() => repository('0-0/0').listAllocations(query()), unavailable);
});

for (const [range, rows] of [
  ['1-1/42', [{ id: 'fixture' }]], ['0-1/42', [{ id: 'fixture' }]],
  ['0-42/42', []], ['1-0/42', []], ['0-50/100', Array.from({length: 51}, () => ({id:'fixture'}))],
  ['*/42', []], ['*/0', [{ id: 'fixture' }]], ['9007199254740993-9007199254740993/42', []],
]) {
  test('rejects contradictory range ' + range, async () => {
    await assert.rejects(() => repository(range, rows).listAllocations(query()), unavailable);
  });
}

test('malformed successful response body is sanitized even with invalid header', async () => {
  await assert.rejects(() => repository('garbage', [], {body:'not-json'}).listAllocations(query()), unavailable);
  await assert.rejects(() => repository('*/0', [], {body:'not-json'}).listAllocations(query()), unavailable);
});

test('valid partial success and later page retain exact totals', async () => {
  const result = await repository('50-50/51', [{id:'fixture'}], {status:206}).listAllocations(new URLSearchParams({page:'1'}));
  assert.equal(result.total, 51);
  assert.equal(result.rows.length, 1);
});

test('unsuccessful upstream responses remain unavailable (including out-of-range status)', async () => {
  await assert.rejects(() => repository('*/42', [], {status:416}).listAllocations(new URLSearchParams({page:'1'})), unavailable);
});

const listings = [
  ['users', r => r.listUsers(query())], ['deposits', r => r.listDeposits(query())],
  ['fundings', r => r.listCanonicalFundings(query())], ['withdrawals', r => r.listWithdrawals(query())],
  ['canonical withdrawals', r => r.listCanonicalWithdrawals(query(),true)], ['transactions', r => r.listTransactions(query())],
  ['allocations', r => r.listAllocations(query())], ['reconciliation runs', r => r.listReconciliationRuns(query())],
  ['reconciliation items', r => r.listReconciliationItems(query())], ['provider webhooks', r => r.listProviderWebhooks(query())],
];
for (const [name, read] of listings) {
  test(name + ' cannot turn unknown count into an empty listing', async () => {
    await assert.rejects(() => read(repository(undefined)), unavailable);
    assert.deepEqual(await read(repository('*/0')), {rows:[],total:0});
  });
}
