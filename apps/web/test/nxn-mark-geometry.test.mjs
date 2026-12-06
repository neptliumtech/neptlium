import test from 'node:test';
import assert from 'node:assert/strict';
import { NXN_OUTLINE, NXN_MARK_PATH, NXN_RAIL_LINES } from '../../../packages/ui/src/shell/brandGeometry.ts';

// Regression contract: outline traced from the owner's supplied 1000030759.png.
const approvedPath = 'M3 28.5L7.0263 20.7829L5.2368 19.3289L10.9408 11.4553L11.6118 12.0368L15.4145 4.6776L25.7039 10.1355L20.8947 19.6645L21.5658 20.1118L29.0592 5.7961L37 10.2697L28.7237 26.1066L30.2447 27.4263L24.6526 35.3224L20.1789 31.6539L16.6447 29.775L16.8461 28.8355L16.2197 28.4776L13.2447 34.2711Z';

test('NXN retains the owner-approved stepped silhouette exactly', () => {
  assert.equal(NXN_MARK_PATH, approvedPath);
  assert.equal(NXN_OUTLINE.length, 19);
  assert.ok(NXN_OUTLINE.every(([x, y]) => x >= 0 && x <= 40 && y >= 0 && y <= 40));
});

test('capital rails retain the three reference-derived directional axes', () => {
  assert.equal(NXN_RAIL_LINES.length, 3);
  for (const [start, end] of NXN_RAIL_LINES) {
    assert.ok(start[1] > end[1]);
    assert.ok([...start, ...end].every((v) => v >= 0 && v <= 64));
  }
  assert.ok(NXN_RAIL_LINES[0][0][0] < NXN_RAIL_LINES[0][1][0]);
  assert.ok(NXN_RAIL_LINES[1][0][0] > NXN_RAIL_LINES[1][1][0]);
  assert.ok(NXN_RAIL_LINES[2][0][0] < NXN_RAIL_LINES[2][1][0]);
});
