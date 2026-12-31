import test from 'node:test';
import assert from 'node:assert/strict';
import { authorizeProviderOperation } from '../dist/provider-management-authority.js';

const principal = { subject: 'operator', environment: 'production', scopes: ['privy.inspect', 'privy.policy.create'] };
test('explicit read and write scopes are recognized', () => {
  assert.equal(authorizeProviderOperation(principal, 'production', 'privy.inspect'), 'read');
  assert.equal(authorizeProviderOperation(principal, 'production', 'privy.policy.create'), 'write');
});
test('cross-environment and unscoped access denied', () => {
  assert.throws(() => authorizeProviderOperation(principal, 'development', 'privy.inspect'));
  assert.throws(() => authorizeProviderOperation(principal, 'production', 'alchemy.webhook.configure'));
});
test('unknown operations and missing subject denied', () => {
  assert.throws(() => authorizeProviderOperation({...principal, scopes: ['constructor']}, 'production', 'constructor'));
  assert.throws(() => authorizeProviderOperation({...principal, subject: ''}, 'production', 'privy.inspect'));
});
