import test from 'node:test';
import assert from 'node:assert/strict';
import { SupabasePrivyDevelopmentBindingReader } from '../dist/privy-development-binding-reader.js';

const principalId = '11111111-1111-4111-8111-111111111111';
const supabaseSubject = '22222222-2222-4222-8222-222222222222';
const scope = { principalId, supabaseSubject, appId: 'dev_fixture' };
const row = {
  environment: 'development', state: 'verified', principalId, supabaseSubject,
  appId: 'dev_fixture', privyUserId: 'did:privy:fixture', walletId: 'wallet_fixture',
  ownerQuorumId: 'quorum_fixture', address: '0x1111111111111111111111111111111111111111',
  expectedPolicyIds: ['policy_fixture'],
};
const config = { environment: 'development', origin: 'https://ntbaoylcrwkowqqvzkno.supabase.co', serverKey: 'sb_secret_fixture' };
function adapter(fetcher) { return new SupabasePrivyDevelopmentBindingReader(config, fetcher); }

test('scoped RPC returns only one verified Dev binding', async () => {
  const result = await adapter(async (url, init) => {
    assert.match(url, /\/rpc\/read_verified_privy_development_bindings$/);
    assert.deepEqual(JSON.parse(init.body), {
      p_principal: principalId, p_subject: supabaseSubject, p_app_id: 'dev_fixture',
    });
    assert.equal(init.redirect, 'error');
    return Response.json([row]);
  }).findVerifiedDevelopmentBindings(scope);
  assert.equal(result.length, 1);
  assert.equal(result[0].walletId, row.walletId);
});
test('wrong principal, app, environment, revocation, duplicate or missing rows fail closed', async () => {
  const invalid = [
    [], [row, row], [{ ...row, state: 'revoked' }],
    [{ ...row, appId: 'another' }], [{ ...row, principalId: '33333333-3333-4333-8333-333333333333' }],
    [{ ...row, environment: 'production' }], [{ ...row, expectedPolicyIds: ['p', 'p'] }],
  ];
  for (const rows of invalid) {
    await assert.rejects(adapter(async () => Response.json(rows)).findVerifiedDevelopmentBindings(scope));
  }
});
test('database outage and malformed response fail closed', async () => {
  for (const response of [new Response('', { status: 503 }), new Response('{', { status: 200 }),
    Response.json([{ ...row, address: '0x0000000000000000000000000000000000000000' }])]) {
    await assert.rejects(adapter(async () => response).findVerifiedDevelopmentBindings(scope));
  }
  await assert.rejects(adapter(async () => { throw Error('private'); }).findVerifiedDevelopmentBindings(scope),
    /Privy binding evidence is unavailable/);
});
test('production origin and invalid secret are rejected', () => {
  assert.throws(() => new SupabasePrivyDevelopmentBindingReader({ ...config, origin: 'https://prod.example' }));
  assert.throws(() => new SupabasePrivyDevelopmentBindingReader({ ...config, serverKey: 'public' }));
});
