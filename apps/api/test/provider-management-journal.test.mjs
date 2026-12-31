import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { SupabaseWriteJournal } from '../dist/provider-management-journal.js';
import { ProviderWriteExecutor } from '../dist/provider-management-write.js';

const operation = 'privy.policy.create';
const principal = {
  subject: '11111111-1111-4111-8111-111111111111',
  environment: 'development',
  scopes: [operation],
};
const payload = '{"name":"fixture-only"}';
const id = 'provider-command-001';
function fixture(responses) {
  const events = [];
  const journal = new SupabaseWriteJournal(
    'development',
    'sb_secret_fixture',
    async (url, init) => {
      assert.equal(
        url,
        'https://ntbaoylcrwkowqqvzkno.supabase.co/rest/v1/rpc/provider_management_record',
      );
      assert.equal(init.redirect, 'error');
      assert.equal(init.headers.authorization, undefined);
      events.push(JSON.parse(init.body));
      const next = responses.shift();
      if (next instanceof Error) throw next;
      return Response.json(next);
    },
  );
  const executor = new ProviderWriteExecutor('development', journal, {
    [operation]: async (value) => events.push(value),
  });
  return {
    events,
    journal,
    run: (data = payload) => executor.execute(principal, operation, id, data),
  };
}

test('journal records only the digest and one execution fence across claim and finish', async () => {
  const { run, events } = fixture([true, true]);
  await run();
  assert.equal(events.length, 3);
  assert.equal(events[1], payload);
  assert.equal(events[0].p_digest, createHash('sha256').update(payload).digest('hex'));
  assert.equal(events[0].p_outcome, 'claimed');
  assert.ok(events[0].p_fence);
  assert.deepEqual(events[2], { ...events[0], p_outcome: 'succeeded' });
  assert.ok(!JSON.stringify(events[0]).includes('fixture-only'));
});

test('ambiguous, denied or mismatched claims cannot dispatch', async () => {
  for (const answer of [false, null, 'true', [true], new Error('private')]) {
    const { run, events } = fixture([answer]);
    await assert.rejects(run(), /confirmation unavailable|approval missing/);
    assert.equal(events.length, 1);
  }
  const { journal, events, run } = fixture([]);
  await assert.rejects(journal.claim({ environment: 'production' }), /mismatch/);
  await assert.rejects(run('\ud800'), /Invalid provider/);
  assert.deepEqual(events, []);
});

test('lost or rejected completion never reports success or repeats the provider call', async () => {
  for (const answer of [false, new Error('private')]) {
    const { run, events } = fixture([true, answer]);
    await assert.rejects(run(), /uncertain; journal confirmation missing/);
    assert.equal(events.filter((item) => item === payload).length, 1);
    assert.equal(events.length, 3);
  }
});
