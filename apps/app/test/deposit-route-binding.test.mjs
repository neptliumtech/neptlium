import assert from 'node:assert/strict';
import test from 'node:test';
import { matchDepositRoute } from '../lib/funding/outcome.ts';

const selected = { code: 'USDC_BASE', state: 'ENABLED', asset: 'USDC', network: 'BASE' };
const instruction = {
  capability: selected.code,
  state: 'ENABLED',
  asset: 'USDC',
  network: 'BASE',
  funding_intent_id: 'intent',
  deposit_address: '0x' + '12'.repeat(20),
  memo_or_tag: '123',
};
const check = (changes, route = selected) =>
  matchDepositRoute(
    {
      ok: true,
      intentId: 'intent',
      source: 'RECOVERED',
      instructions: { status: 'RESOLVED', instruction: { ...instruction, ...changes } },
    },
    route,
  ).instructions;
test('receive details require exact intent, selected asset and enabled network', () => {
  assert.deepEqual(check({}).instruction, instruction);
  for (const change of [
    { funding_intent_id: 'other' },
    { capability: 'ETH_BASE' },
    { asset: 'ETH' },
    { network: 'ETHEREUM' },
    { deposit_address: ' ' },
    { deposit_address: 'example' },
    { deposit_address: '0x' + '00'.repeat(20) },
    { state: 'UNKNOWN' },
    { deposit_address: 'abc\nxyz' },
    { memo_or_tag: '\u200b' },
  ]) {
    assert.equal(check(change).status, 'UNAVAILABLE');
    assert.equal(check(change).instruction, undefined);
  }
  assert.equal(check({}, { ...selected, state: 'DISABLED' }).status, 'UNAVAILABLE');
});
test('pending and restricted lookups cannot expose a stale address or memo', () => {
  for (const state of ['PENDING', 'DISABLED', 'INELIGIBLE']) {
    const answer = check({ state });
    assert.equal(answer.instruction.state, state);
    assert.equal(answer.instruction.deposit_address, undefined);
    assert.equal(answer.instruction.memo_or_tag, undefined);
  }
});
