import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import * as review from '../components/movement/review.ts';

function loadMovementReview(available) {
  const source = readFileSync(
    new URL('../components/movement/actions.ts', import.meta.url),
    'utf8',
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  });
  const exports = {};
  const dependencies = {
    '@/lib/api/client': { ApiClientError: class ApiClientError extends Error {} },
    '@/lib/api/financial': {
      async getTransferCapabilities() {
        return {
          capabilities: [{ code: 'USDC_BASE', asset: 'USDC', network: 'BASE', state: 'DISABLED' }],
        };
      },
      async getTransferAliases() {
        return {
          data: [
            {
              id: 'fixture',
              alias: 'Wallet',
              destination_type: 'wallet',
              verification_state: 'verified',
              activation_state: 'active',
            },
          ],
        };
      },
      async getCanonicalBalances() {
        return {
          balances: [{ asset: 'USDC', network: 'BASE', decimals: 6, available_atomic: available }],
        };
      },
    },
    './review': review,
  };
  new Function('require', 'exports', outputText)((name) => dependencies[name], exports);
  return exports.reviewMovement;
}

test('server review accepts exact balances with execution gated and rejects numeric response values', async () => {
  const input = new FormData();
  input.set('capability', 'USDC_BASE');
  input.set('destination', 'fixture');
  input.set('amount', '9007199254.740993');
  const exact = '9007199254740993';
  const validated = await loadMovementReview(exact)({ state: 'idle' }, input);
  assert.equal(validated.state, 'review');
  assert.equal(validated.amountAtomic, exact);
  assert.equal(validated.availableAtomic, exact);
  const numeric = await loadMovementReview(Number(exact))({ state: 'idle' }, input);
  assert.equal(numeric.state, 'error');
  assert.match(numeric.message, /balance could not be verified/);
});
