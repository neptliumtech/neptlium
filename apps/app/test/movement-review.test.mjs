import assert from 'node:assert/strict';
import test from 'node:test';
import { movementAmountAtomic } from '../components/movement/review.ts';

test('movement review preserves exact atomic precision without rounding', () => {
  assert.equal(movementAmountAtomic('9007199254740993.000001', 6), 9007199254740993000001n);
  assert.equal(movementAmountAtomic('1', 0), 1n);
  assert.equal(movementAmountAtomic('0.00000001', 8), 1n);
  for (const invalid of [
    '0',
    '0.000',
    '1.0000001',
    '-1',
    '1e-6',
    '1..2',
    'Infinity',
    '1'.repeat(81),
  ]) {
    assert.equal(movementAmountAtomic(invalid, 6), null, invalid);
  }
  assert.equal(movementAmountAtomic('1', 37), null);
});
