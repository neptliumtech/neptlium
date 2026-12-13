import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../dist/config.js';
import { executeAdminHttp } from '../dist/admin-http.js';
import { createPrincipalAuthenticator } from '../dist/authentication.js';
import { SupabaseTreasuryDestinationRepository } from '../dist/treasury-destination-repository.js';
import { SupabaseAdminRepository } from '../dist/admin-repository.js';
import { ApiError } from '../dist/errors.js';

function fakeRepository(role = 'super_admin', sessionEmail = null) {
  const auditEntries = [];
  const approvals = [];
  return {
    auditEntries,
    approvals,
    getRole: async () => role,
    getSession: async (id) => ({
      id,
      email: sessionEmail,
      fullName: null,
      displayName: null,
      role: 'super_admin',
    }),
    getDashboard: async () => ({}),
    listUsers: async () => ({ rows: [], total: 0 }),
    getUser: async () => null,
    updateUserRole: async () => {},
    setCompliance: async () => {},
    listDeposits: async () => ({ rows: [], total: 0 }),
    listCanonicalFundings: async () => ({ rows: [], total: 0 }),
    listWithdrawals: async () => ({ rows: [], total: 0, totalAmount: 0 }),
    listCanonicalWithdrawals: async () => ({ rows: [], total: 0 }),
    approveWithdrawal: async (...args) => {
      approvals.push(args);
    },
    listTransactions: async () => ({ rows: [], total: 0 }),
    listAllocations: async (_query, pending) => (pending ? [] : { rows: [], total: 0 }),
    listLoginHistory: async () => [],
    listTrustedDevices: async () => [],
    listReconciliationRuns: async () => ({ rows: [], total: 0 }),
    listReconciliationItems: async () => ({ rows: [], total: 0 }),
    listProviderWebhooks: async () => ({ rows: [], total: 0 }),
    audit: async (...args) => {
      auditEntries.push(args);
    },
  };
}
const config = loadConfig({ NODE_ENV: 'test', API_ALLOWED_ORIGINS: 'http://localhost:3002' });
const base = { headers: { authorization: 'Bearer valid-token' }, clientAddress: '127.0.0.1' };
const authenticate = async (token) => (token === 'valid-token' ? { id: 'user-1', assuranceLevel: 'aal2' } : null);
const treasuryRepository = {
  list: async () => [{ id: 'destination-1', status: 'inactive' }],
};

for (const role of ['admin', 'manager', 'analyst', 'operator', 'user']) {
  test(`${role} role is rejected by General Platform Administrator authority`, async () => {
    const response = await executeAdminHttp(
      config,
      { ...base, method: 'GET', url: '/v1/admin/session' },
      { repository: fakeRepository(role), authenticate },
    );
    assert.equal(response.statusCode, 403);
    assert.equal(JSON.parse(response.body).error.code, 'admin_forbidden');
  });
}

test('exact super_admin may access privileged admin API', async () => {
  const response = await executeAdminHttp(
    config,
    { ...base, method: 'GET', url: '/v1/admin/session' },
    { repository: fakeRepository('super_admin'), authenticate },
  );
  assert.equal(response.statusCode, 200);
  assert.equal(JSON.parse(response.body).role, 'super_admin');
});

test('unauthenticated caller cannot reach privileged admin API', async () => {
  const response = await executeAdminHttp(
    config,
    { method: 'GET', url: '/v1/admin/session', headers: {}, clientAddress: '127.0.0.1' },
    { repository: fakeRepository(), authenticate },
  );
  assert.equal(response.statusCode, 401);
  assert.equal(JSON.parse(response.body).error.code, 'authentication_required');
});

test('treasury control plane enforces 401, 403, then permits platform admin domain access', async () => {
  const unauthenticated = await executeAdminHttp(
    config,
    {
      method: 'GET',
      url: '/v1/admin/treasury-destinations',
      headers: {},
      clientAddress: '127.0.0.1',
    },
    { repository: fakeRepository(), treasuryRepository, authenticate },
  );
  assert.equal(unauthenticated.statusCode, 401);

  const customer = await executeAdminHttp(
    config,
    { ...base, method: 'GET', url: '/v1/admin/treasury-destinations' },
    { repository: fakeRepository('user'), treasuryRepository, authenticate },
  );
  assert.equal(customer.statusCode, 403);

  const platformAdmin = await executeAdminHttp(
    config,
    { ...base, method: 'GET', url: '/v1/admin/treasury-destinations' },
    { repository: fakeRepository('super_admin'), treasuryRepository, authenticate },
  );
  assert.equal(platformAdmin.statusCode, 200);
  assert.equal(JSON.parse(platformAdmin.body)[0].id, 'destination-1');
});

test('verified ownership cannot activate while durable operational readiness is unavailable', async () => {
  let transitionCalls = 0;
  const response = await executeAdminHttp(
    config,
    {
      ...base,
      method: 'POST',
      url: '/v1/admin/treasury-destinations/destination-1/activate',
      headers: { ...base.headers, 'idempotency-key': 'activate-command-1' },
      payload: '{}',
    },
    {
      repository: fakeRepository(),
      authenticate,
      treasuryRepository: {
        get: async () => ({
          id: 'destination-1',
          asset: 'USDC',
          network: 'BASE',
          environment: 'test',
          verification_state: 'verified',
          status: 'inactive',
        }),
        transition: async () => {
          transitionCalls += 1;
        },
      },
    },
  );
  assert.equal(response.statusCode, 409);
  assert.equal(
    JSON.parse(response.body).error.code,
    'treasury_destination_operational_readiness_unavailable',
  );
  assert.equal(transitionCalls, 0);
});

test('treasury RPC uses the authenticated admin JWT and never service-role identity as actor authority', async () => {
  const calls = [];
  const repository = new SupabaseTreasuryDestinationRepository(
    'https://example.supabase.co',
    'service-role-secret',
    async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify([{ id: 'destination-1' }]), { status: 200 });
    },
  );
  await repository.create({
    __accessToken: 'authenticated-admin-jwt',
    p_actor_id: 'user-1',
  });
  assert.equal(calls[0].init.headers.authorization, 'Bearer authenticated-admin-jwt');
  assert.equal(calls[0].init.headers.apikey, 'service-role-secret');
  await assert.rejects(
    () => repository.create({ p_actor_id: 'user-1' }),
    /command identity is required/,
  );
});

test('admin preflight allows only configured production origin without authentication', async () => {
  const productionCors = loadConfig({
    NODE_ENV: 'production',
    API_ALLOWED_ORIGINS: 'https://app.neptlium.com,https://admin.neptlium.com',
  });
  const response = await executeAdminHttp(productionCors, {
    method: 'OPTIONS',
    url: '/v1/admin/session',
    headers: {
      origin: 'https://admin.neptlium.com',
      'access-control-request-method': 'GET',
    },
    clientAddress: '127.0.0.1',
  });
  assert.equal(response.statusCode, 204);
  assert.equal(response.headers['access-control-allow-origin'], 'https://admin.neptlium.com');
  assert.match(response.headers['access-control-allow-methods'], /GET/);
  assert.equal(response.headers.vary, 'Origin');
});

test('admin CORS also permits the configured authenticated app origin', async () => {
  const productionCors = loadConfig({ NODE_ENV: 'production' });
  const response = await executeAdminHttp(productionCors, {
    method: 'OPTIONS',
    url: '/v1/admin/session',
    headers: { origin: 'https://app.neptlium.com' },
    clientAddress: '127.0.0.1',
  });
  assert.equal(response.statusCode, 204);
  assert.equal(response.headers['access-control-allow-origin'], 'https://app.neptlium.com');
});

test('admin route rejects disallowed browser origin and never emits wildcard CORS', async () => {
  const response = await executeAdminHttp(
    config,
    {
      ...base,
      method: 'GET',
      url: '/v1/admin/session',
      headers: { ...base.headers, origin: 'https://attacker.example' },
    },
    { repository: fakeRepository(), authenticate },
  );
  assert.equal(response.statusCode, 403);
  assert.equal(response.headers['access-control-allow-origin'], undefined);
  assert.equal(JSON.parse(response.body).error.code, 'forbidden');
});

test('legacy deposit completion remains fail closed and audited', async () => {
  const repository = fakeRepository();
  const response = await executeAdminHttp(
    config,
    {
      ...base,
      method: 'POST',
      url: '/v1/admin/deposits/deposit-1/complete',
      headers: { ...base.headers, 'idempotency-key': 'deposit-completion-1' },
      payload: '{}',
    },
    { repository, authenticate },
  );
  assert.equal(response.statusCode, 409);
  assert.equal(JSON.parse(response.body).error.code, 'deposit_completion_unavailable');
  assert.ok(
    repository.auditEntries.some((entry) => String(entry[1]).includes('deposit.complete.blocked')),
  );
});

test('canonical email identity alone is insufficient without persisted super_admin role', async () => {
  const response = await executeAdminHttp(
    config,
    { ...base, method: 'GET', url: '/v1/admin/session' },
    { repository: fakeRepository('admin', 'Neptlium@gmail.com'), authenticate },
  );
  assert.equal(response.statusCode, 403);
  assert.equal(JSON.parse(response.body).error.code, 'admin_forbidden');
});

const governedTransferId = '6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b';

test('governed withdrawal approval persists approval only and cannot manufacture submission or settlement', async () => {
  const repository = fakeRepository();
  const response = await executeAdminHttp(
    config,
    {
      ...base,
      method: 'POST',
      url: `/v1/admin/withdrawals/${governedTransferId}/approve`,
      headers: { ...base.headers, 'idempotency-key': 'approval-transfer-1' },
      payload: '{}',
    },
    { repository, authenticate },
  );
  assert.equal(response.statusCode, 200);
  assert.deepEqual(repository.approvals[0], [
    governedTransferId,
    'user-1',
    response.headers['x-request-id'],
    'approval-transfer-1',
  ]);
  const body = JSON.parse(response.body);
  assert.equal(body.status, 'approved');
  assert.equal(body.provider_submission, 'not_performed');
  assert.ok(repository.auditEntries.some((entry) => entry[1] === 'admin.withdrawal.approve'));
  assert.ok(
    repository.auditEntries.some(
      (entry) => entry[5]?.provider_submission === false && entry[5]?.settlement === false,
    ),
  );
  assert.equal(
    repository.auditEntries.some((entry) => entry[1] === 'admin.withdrawal.approve.failed'),
    false,
  );
});

test('legacy wallet_transactions identifiers are rejected before the governed approval RPC', async () => {
  const repository = fakeRepository();
  const response = await executeAdminHttp(
    config,
    {
      ...base,
      method: 'POST',
      url: '/v1/admin/withdrawals/legacy-withdrawal-1/approve',
      headers: { ...base.headers, 'idempotency-key': 'approval-legacy-1' },
      payload: '{}',
    },
    { repository, authenticate },
  );
  assert.equal(response.statusCode, 404);
  assert.equal(JSON.parse(response.body).error.code, 'governed_withdrawal_not_found');
  assert.equal(repository.approvals.length, 0);
  assert.equal(
    repository.auditEntries.some((entry) => entry[1] === 'admin.withdrawal.approve'),
    false,
  );
  const failure = repository.auditEntries.find(
    (entry) => entry[1] === 'admin.withdrawal.approve.failed',
  );
  assert.ok(failure);
  assert.equal(failure[2], 'transfer_execution');
  assert.equal(failure[5].code, 'governed_withdrawal_not_found');
  assert.equal(failure[5].provider_submission, false);
  assert.equal(failure[5].settlement, false);
});

test('governed approval failure is audited as failed and never as approved', async () => {
  const repository = fakeRepository();
  repository.approveWithdrawal = async () => {
    throw new ApiError(
      409,
      'withdrawal_not_pending_approval',
      'This governed withdrawal is not pending approval',
    );
  };
  const response = await executeAdminHttp(
    config,
    {
      ...base,
      method: 'POST',
      url: `/v1/admin/withdrawals/${governedTransferId}/approve`,
      headers: { ...base.headers, 'idempotency-key': 'approval-transfer-2' },
      payload: '{}',
    },
    { repository, authenticate },
  );
  assert.equal(response.statusCode, 409);
  assert.equal(JSON.parse(response.body).error.code, 'withdrawal_not_pending_approval');
  assert.equal(
    repository.auditEntries.some((entry) => entry[1] === 'admin.withdrawal.approve'),
    false,
  );
  const failure = repository.auditEntries.find(
    (entry) => entry[1] === 'admin.withdrawal.approve.failed',
  );
  assert.ok(failure);
  assert.equal(failure[3], governedTransferId);
  assert.equal(failure[5].code, 'withdrawal_not_pending_approval');
});

test('governed approval RPC exceptions map to distinct operator errors', async () => {
  const cases = [
    [{ code: 'P0001', message: 'governed transfer not found' }, 404, 'governed_withdrawal_not_found'],
    [{ code: '22P02', message: 'invalid input syntax for type uuid' }, 404, 'governed_withdrawal_not_found'],
    [{ code: 'P0001', message: 'transfer must be pending approval' }, 409, 'withdrawal_not_pending_approval'],
    [{ code: 'P0001', message: 'transfer owner cannot self-approve' }, 409, 'withdrawal_approval_unavailable'],
    [{ code: 'XX000', message: 'unexpected' }, 503, 'withdrawal_approval_unavailable'],
  ];
  for (const [payload, status, code] of cases) {
    const calls = [];
    const repository = new SupabaseAdminRepository(
      'https://supabase.invalid',
      'sb_secret_test',
      async (url, init) => {
        calls.push([url, init]);
        return new Response(JSON.stringify(payload), { status: 400 });
      },
    );
    await assert.rejects(
      repository.approveWithdrawal(governedTransferId, 'user-1', 'request-1', 'approval-key-1'),
      (error) => error instanceof ApiError && error.status === status && error.code === code,
    );
    assert.equal(calls.length, 1);
    assert.match(String(calls[0][0]), /\/rest\/v1\/rpc\/approve_transfer_execution$/);
  }
});

test('withdrawal rejection remains fail closed until governed release policy is implemented', async () => {
  const repository = fakeRepository();
  const response = await executeAdminHttp(
    config,
    {
      ...base,
      method: 'POST',
      url: '/v1/admin/withdrawals/transfer-1/reject',
      headers: { ...base.headers, 'idempotency-key': 'rejection-transfer-1' },
      payload: '{}',
    },
    { repository, authenticate },
  );
  assert.equal(response.statusCode, 409);
  assert.equal(JSON.parse(response.body).error.code, 'withdrawal_rejection_unavailable');
  assert.ok(
    repository.auditEntries.some((entry) => String(entry[1]).includes('withdrawal.reject.blocked')),
  );
});

test('legacy allocation authorization remains fail closed and audited', async () => {
  const repository = fakeRepository();
  const response = await executeAdminHttp(
    config,
    {
      ...base,
      method: 'POST',
      url: '/v1/admin/allocations/allocation-1/approve',
      headers: { ...base.headers, 'idempotency-key': 'allocation-approval-1' },
      payload: '{}',
    },
    { repository, authenticate },
  );
  assert.equal(response.statusCode, 409);
  assert.equal(JSON.parse(response.body).error.code, 'allocation_authorization_unavailable');
  assert.ok(
    repository.auditEntries.some((entry) =>
      String(entry[1]).includes('allocation.approve.blocked'),
    ),
  );
});

const aal1Authenticate = async (token) => (token === 'valid-token' ? { id: 'user-1', assuranceLevel: 'aal1' } : null);

test('super_admin is denied with admin_mfa_required until the verified session reaches AAL2', async () => {
  const repository = fakeRepository('super_admin');
  const response = await executeAdminHttp(
    config,
    { ...base, method: 'GET', url: '/v1/admin/session' },
    { repository, authenticate: aal1Authenticate },
  );
  assert.equal(response.statusCode, 403);
  assert.equal(JSON.parse(response.body).error.code, 'admin_mfa_required');
  assert.ok(
    repository.auditEntries.some(
      (entry) => entry[1] === 'admin.mfa.required' && entry[5]?.actual_assurance_level === 'aal1',
    ),
  );
});

test('AAL2 is enforced on every admin route, including governed mutations, and fails closed without a level', async () => {
  for (const authenticateWithoutAal2 of [aal1Authenticate, async () => ({ id: 'user-1' })]) {
    for (const [method, url] of [
      ['GET', '/v1/admin/session'],
      ['GET', '/v1/admin/treasury-destinations'],
      ['GET', '/v1/admin/reconciliation/runs'],
      ['POST', '/v1/admin/withdrawals/transfer-1/approve'],
      ['GET', '/v1/admin/does-not-exist'],
    ]) {
      const repository = fakeRepository('super_admin');
      const response = await executeAdminHttp(
        config,
        {
          ...base,
          method,
          url,
          headers: { ...base.headers, 'idempotency-key': 'approval-transfer-1' },
          ...(method === 'POST' ? { payload: '{}' } : {}),
        },
        { repository, treasuryRepository, authenticate: authenticateWithoutAal2 },
      );
      assert.equal(response.statusCode, 403, `${method} ${url}`);
      assert.equal(JSON.parse(response.body).error.code, 'admin_mfa_required', `${method} ${url}`);
      assert.equal(repository.approvals.length, 0, `${method} ${url}`);
    }
  }
});

test('AAL2 does not substitute for the persisted super_admin role', async () => {
  const repository = fakeRepository('admin');
  const response = await executeAdminHttp(
    config,
    { ...base, method: 'GET', url: '/v1/admin/session' },
    { repository, authenticate },
  );
  assert.equal(response.statusCode, 403);
  assert.equal(JSON.parse(response.body).error.code, 'admin_forbidden');
  assert.ok(repository.auditEntries.some((entry) => entry[1] === 'admin.authorization.denied'));
});

function unsignedToken(claims) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}.signature`;
}

function principalAuthenticator(verifier) {
  return createPrincipalAuthenticator(
    config,
    { resolveActivePrincipal: async () => ({ principal: { id: 'principal-1' } }) },
    undefined,
    verifier,
  );
}

test('assurance level is read only from a token Supabase Auth has verified for the same subject', async () => {
  const aal2Token = unsignedToken({ sub: 'subject-1', aal: 'aal2' });

  const verifiedCalls = [];
  const verified = principalAuthenticator(async (token) => {
    verifiedCalls.push(token);
    return 'subject-1';
  });
  const principal = await verified(aal2Token);
  assert.deepEqual(verifiedCalls, [aal2Token]);
  assert.equal(principal.id, 'principal-1');
  assert.equal(principal.assuranceLevel, 'aal2');

  const rejected = principalAuthenticator(async () => null);
  assert.equal(await rejected(aal2Token), null);

  const otherSubject = principalAuthenticator(async () => 'subject-2');
  assert.equal((await otherSubject(aal2Token)).assuranceLevel, 'aal1');

  const accept = principalAuthenticator(async () => 'subject-1');
  assert.equal((await accept(unsignedToken({ sub: 'subject-1', aal: 'aal1' }))).assuranceLevel, 'aal1');
  assert.equal((await accept(unsignedToken({ sub: 'subject-1' }))).assuranceLevel, 'aal1');
  assert.equal((await accept(unsignedToken({ sub: 'subject-1', aal: 'AAL2' }))).assuranceLevel, 'aal1');
  assert.equal((await accept('not-a-jwt')).assuranceLevel, 'aal1');
  assert.equal((await accept('a.%%%.c')).assuranceLevel, 'aal1');
});
