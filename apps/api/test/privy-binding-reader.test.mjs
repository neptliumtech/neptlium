import test from 'node:test';
import assert from 'node:assert/strict';
import { UnconfiguredPrivyBindingReader } from '../dist/privy-binding-reader.js';

test('Privy reader refuses to infer quorum binding from TEST ownership evidence', async () => {
  const reader = new UnconfiguredPrivyBindingReader();
  await assert.rejects(
    reader.findVerifiedDevelopmentBindings({
      principalId: '11111111-1111-4111-8111-111111111111',
      supabaseSubject: '22222222-2222-4222-8222-222222222222',
      appId: 'dev_fixture',
    }),
    /Verified Privy binding registry is not configured/,
  );
});
