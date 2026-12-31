import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  alchemyAddressReconciliation,
  productionBaseRegistry,
} from '../dist/alchemy-address-reconciliation.js';
const principal = {
  environment: 'production',
  subject: 'operator',
  scopes: ['alchemy.inspect', 'alchemy.webhook.configure'],
};
const id = 'request-123456789';
const [a, b, c] = ['a', 'b', 'c'].map((x) => '0x' + x.repeat(40));
function fixture(options = {}) {
  const calls = [],
    outcomes = [];
  let applied = false,
    consumed = false;
  const state = { active: [a, '0x' + 'A'.repeat(40)], retired: [b] };
  const client = alchemyAddressReconciliation({
    environment: 'production',
    token: 'fixture',
    webhookId: 'wh_fixture',
    registry: async () => state,
    journal: {
      async claim(claim) {
        if (consumed || options.deny) return false;
        consumed = true;
        calls.push(claim.payloadDigest);
        return true;
      },
      async finish(_, outcome) {
        outcomes.push(outcome);
      },
    },
    request: async (url, init) => {
      const target = new URL(url);
      assert.equal(target.origin, 'https://dashboard.alchemy.com');
      assert.equal(init.redirect, 'error');
      calls.push(init.method);
      if (init.method === 'PATCH') {
        assert.equal(target.pathname, '/api/update-webhook-addresses');
        assert.deepEqual(JSON.parse(init.body), {
          webhook_id: 'wh_fixture',
          addresses_to_add: [a],
          addresses_to_remove: [b],
        });
        applied = !options.stale;
        return Response.json({});
      }
      assert.equal(target.searchParams.get('webhook_id'), 'wh_fixture');
      const after = target.searchParams.get('after');
      if (after) assert.equal(after, 'a+b');
      return Response.json({
        data: [after ? c : applied ? a : b],
        pagination: {
          total_count: options.partial ? 3 : 2,
          cursors: after ? {} : { after: 'a+b' },
        },
      });
    },
  });
  return { client, calls, outcomes, state };
}
test('paged inventory preserves unmanaged addresses, binds exact patch and verifies readback', async () => {
  const { client, calls, outcomes } = fixture();
  const payload = await client.plan(principal);
  await client.apply(principal, id, payload);
  assert.deepEqual(calls, [
    'GET',
    'GET',
    createHash('sha256').update(payload).digest('hex'),
    'GET',
    'GET',
    'PATCH',
    'GET',
    'GET',
  ]);
  assert.deepEqual(outcomes, ['succeeded']);
  assert.equal(await client.plan(principal), null);
  await assert.rejects(client.apply(principal, id, payload), /approval/);
  assert.equal(calls.filter((x) => x === 'PATCH').length, 1);
});
test('incomplete inventory and conflicting lifecycle fail closed', async () => {
  await assert.rejects(fixture({ partial: true }).client.plan(principal), /Incomplete/);
  const { client, state } = fixture();
  state.retired.push(a);
  await assert.rejects(client.plan(principal), /Conflicting/);
});
test('environment, scope and journal independently gate changes', async () => {
  const { client, calls } = fixture({ deny: true });
  await assert.rejects(client.plan({ ...principal, environment: 'development' }), /denied/);
  await assert.rejects(
    client.apply({ ...principal, scopes: ['alchemy.inspect'] }, id, '{}'),
    /denied/,
  );
  await assert.rejects(client.apply(principal, id, '{}'), /approval/);
  assert.deepEqual(calls, []);
});
test('retirement reversed after approval stops patch', async () => {
  const { client, state, calls, outcomes } = fixture();
  const payload = await client.plan(principal);
  state.retired = [];
  await assert.rejects(client.apply(principal, id, payload), /uncertain/);
  assert.ok(!calls.includes('PATCH'));
  assert.deepEqual(outcomes, ['uncertain']);
});
test('stale readback is uncertain and never retries the patch', async () => {
  const { client, calls, outcomes } = fixture({ stale: true });
  await assert.rejects(client.apply(principal, id, await client.plan(principal)), /uncertain/);
  assert.deepEqual(outcomes, ['uncertain']);
  assert.equal(calls.filter((x) => x === 'PATCH').length, 1);
});

test('Base registry requires complete live USDC history and explicit confirmed retirements', async () => {
  const row = {
    asset: 'USDC',
    network: 'BASE',
    environment: 'live',
    memo_or_tag: null,
    status: 'active',
    deposit_address: a,
  };
  const revoked = { ...row, status: 'revoked', deposit_address: b };
  const read = (rows, retired = [], range = '0-' + (rows.length - 1) + '/' + rows.length) =>
    productionBaseRegistry('sb_secret_fixture', retired, async (url, init) => {
      assert.equal(new URL(url).origin, 'https://udghxwlhztwxvkjaefjh.supabase.co');
      assert.equal(init.redirect, 'error');
      assert.equal(init.headers.Prefer, 'count=exact');
      return Response.json(rows, { headers: { 'content-range': range } });
    })();
  assert.deepEqual(await read([row, revoked]), { active: [a], retired: [] });
  assert.deepEqual(await read([row, revoked], [b]), { active: [a], retired: [b] });
  await assert.rejects(read([row], [], '0-0/2'), /Incomplete/);
  await assert.rejects(read([row, row]), /Ambiguous/);
  await assert.rejects(read([{ ...row, environment: 'test' }]), /Unexpected/);
  await assert.rejects(read([{ ...row, memo_or_tag: '42' }]), /Memo/);
  await assert.rejects(read([row], [b]), /Unverified/);
  await assert.rejects(read([{ ...revoked, status: 'suspended' }], [b]), /Unverified/);
});
