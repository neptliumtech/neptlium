import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPrivyProductionPreflight,
  productionPrivyBindingCheck,
} from '../dist/privy-production-preflight.js';

const project = 'https://udghxwlhztwxvkjaefjh.supabase.co';
const issuer = project + '/auth/v1';
const runtime = {
  NODE_ENV: 'production',
  SUPABASE_URL: project,
  SUPABASE_ANON_KEY: 'public-fixture',
  SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_fixture',
};
const app = {
  environment: 'production',
  appId: 'fixture-app',
  issuer,
  audience: 'authenticated',
  jwksUrl: issuer + '/.well-known/jwks.json',
  subjectClaim: 'sub',
  policyIds: ['policy-one'],
};
const id = '11111111-1111-4111-8111-111111111111';
const sub = '22222222-2222-4222-8222-222222222222';
const binding = {
  environment: 'production',
  accountKind: 'personal',
  state: 'verified',
  verifiedAt: '2025-01-01T00:00:00Z',
  revokedAt: null,
  principalId: id,
  supabaseSubject: sub,
  appId: app.appId,
  privyUserId: 'did:privy:test',
  walletId: 'wallet',
  ownerQuorumId: 'quorum',
  address: '0x' + '1'.repeat(40),
  expectedPolicyIds: app.policyIds,
};
function token(patch = {}) {
  return (
    'header.' +
    Buffer.from(
      JSON.stringify({
        sub,
        iss: issuer,
        aud: 'authenticated',
        aal: 'aal2',
        role: 'authenticated',
        exp: Math.floor(Date.now() / 1000) + 3600,
        session_id: '33333333-3333-4333-8333-333333333333',
        is_anonymous: false,
        ...patch,
      }),
    ).toString('base64url') +
    '.signature'
  );
}
function fixture(rows = [binding], settings = {}, config = {}, status = 200) {
  const calls = [];
  const run = createPrivyProductionPreflight(
    { ...runtime, ...config },
    app.appId,
    {
      approvedApplication: { ...app, ...settings },
      activePersonalBindings: async (query) => {
        calls.push(query);
        return rows;
      },
    },
    async (url, init) => {
      calls.push({ url, init });
      if (url === issuer + '/user') return Response.json({ id: sub }, { status });
      if (url.startsWith(project + '/rest/v1/identity_provider_subjects?'))
        return Response.json([
          { principal_id: id, provider: 'SUPABASE_AUTH', provider_subject: sub, status: 'ACTIVE' },
        ]);
      if (url.startsWith(project + '/rest/v1/identity_principals?'))
        return Response.json([{ id, status: 'ACTIVE' }]);
      throw Error('unexpected URL');
    },
  );
  return { calls, run };
}

test('preflight pins production Supabase and resolves personal binding without granting authority', async () => {
  const { calls, run } = fixture();
  assert.deepEqual(await run(token()), {
    environment: 'production',
    personalBindingMatched: true,
    providerEvidenceVerified: false,
    signingAuthorized: false,
    fundingAuthorized: false,
    canonical: false,
  });
  assert.equal(calls.length, 4);
  assert.deepEqual(calls[3], { project, principalId: id, subject: sub, appId: app.appId });
  assert.ok(
    calls.slice(0, 3).every(({ init }) => init.redirect === 'error' && init.cache === 'no-store'),
  );
  assert.equal(calls[0].init.headers.apikey, runtime.SUPABASE_ANON_KEY);
});
test('rejects preview, foreign project, app or trust settings before reading a token', () => {
  for (const patch of [
    { appId: 'other' },
    { issuer: 'other' },
    { jwksUrl: 'other' },
    { audience: 'other' },
    { subjectClaim: 'email' },
    { policyIds: [] },
  ])
    assert.throws(() => fixture([], patch));
  for (const config of [
    { NODE_ENV: 'preview' },
    { SUPABASE_URL: 'https://ntbaoylcrwkowqqvzkno.supabase.co' },
  ])
    assert.throws(() => fixture([], {}, config));
});
test('failed authentication and invalid claims cannot access binding storage', async () => {
  const denied = fixture([], {}, {}, 401);
  await assert.rejects(denied.run(token()));
  assert.equal(denied.calls.length, 1);
  for (const patch of [
    { sub: id },
    { aal: 'aal1' },
    { role: 'service_role' },
    { session_id: null },
    { session_id: 'missing' },
    { exp: 1 },
    { exp: '9999999999' },
    { aud: 'other' },
    { iss: 'other' },
    { is_anonymous: true },
  ]) {
    const { run, calls } = fixture();
    await assert.rejects(run(token(patch)));
    assert.equal(calls.length, 3);
  }
});
test('rejects ambiguous, revoked, mis-scoped and drifted binding evidence', async () => {
  for (const rows of [
    [],
    [binding, binding],
    ...[
      { principalId: sub },
      { supabaseSubject: id },
      { accountKind: 'business' },
      { appId: 'other' },
      { revokedAt: '2026-01-01' },
      { environment: 'development' },
      { verifiedAt: '2999-01-01' },
      { expectedPolicyIds: ['other'] },
      { walletId: '../wallet' },
    ].map((patch) => [{ ...binding, ...patch }]),
  ]) {
    await assert.rejects(fixture(rows).run(token()), { code: 'provider_wallet_conflict' });
  }
});

test('production composition resolves the binding exclusively from a server RPC after authentication', async () => {
  for (const rows of [
    [binding],
    [],
    [binding, binding],
    [{ ...binding, revokedAt: '2025-01-01' }],
  ]) {
    let lookups = 0;
    const run = productionPrivyBindingCheck(runtime, app.appId, app, async (url, init) => {
      if (url === issuer + '/user') return Response.json({ id: sub });
      if (url.startsWith(project + '/rest/v1/identity_provider_subjects?'))
        return Response.json([
          { principal_id: id, provider: 'SUPABASE_AUTH', provider_subject: sub, status: 'ACTIVE' },
        ]);
      if (url.startsWith(project + '/rest/v1/identity_principals?'))
        return Response.json([{ id, status: 'ACTIVE' }]);
      assert.equal(url, project + '/rest/v1/rpc/inspect_production_personal_privy_binding');
      assert.equal(init.redirect, 'error');
      assert.equal(init.headers.apikey, runtime.SUPABASE_SERVICE_ROLE_KEY);
      assert.deepEqual(JSON.parse(init.body), {
        p_principal: id,
        p_subject: sub,
        p_application: app.appId,
      });
      lookups++;
      return Response.json(rows);
    });
    if (rows.length === 1 && rows[0] === binding)
      assert.equal((await run(token())).signingAuthorized, false);
    else await assert.rejects(run(token()));
    assert.equal(lookups, 1);
  }
});

test('preflight rejects mixed credential roles and malformed bearer tokens before network access', async () => {
  for (const patch of [
    { SUPABASE_ANON_KEY: 'sb_secret_wrong' },
    { SUPABASE_SERVICE_ROLE_KEY: 'sb_publishable_wrong' },
    { SUPABASE_SERVICE_ROLE_KEY: runtime.SUPABASE_ANON_KEY },
  ])
    assert.throws(() => fixture([], {}, patch));
  const { run, calls } = fixture();
  for (const value of ['', 'not-a-token', 'Bearer ' + token(), token() + ' ']) {
    await assert.rejects(run(value), { code: 'provider_wallet_conflict' });
  }
  assert.equal(calls.length, 0);
});

test('mismatched or suspended identity rows cannot reach the privileged binding lookup', async () => {
  for (const [subjectPatch, principalPatch] of [
    [{ provider_subject: id }, {}],
    [{ provider: 'OTHER' }, {}],
    [{}, { status: 'SUSPENDED' }],
    [{}, { suspended_at: '2025-01-01' }],
    [{}, { retired_at: '2025-01-01' }],
  ]) {
    let lookups = 0;
    const run = productionPrivyBindingCheck(runtime, app.appId, app, async (url) => {
      if (url === issuer + '/user') return Response.json({ id: sub });
      if (url.startsWith(project + '/rest/v1/identity_provider_subjects?'))
        return Response.json([
          {
            principal_id: id,
            provider: 'SUPABASE_AUTH',
            provider_subject: sub,
            status: 'ACTIVE',
            ...subjectPatch,
          },
        ]);
      if (url.startsWith(project + '/rest/v1/identity_principals?'))
        return Response.json([{ id, status: 'ACTIVE', ...principalPatch }]);
      lookups++;
      return Response.json([binding]);
    });
    await assert.rejects(run(token()), { code: 'provider_wallet_conflict' });
    assert.equal(lookups, 0);
  }
});
