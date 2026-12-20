import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import {
  createSandboxOnrampSession,
  observeSandboxOnrampSession,
  SupabaseSandboxOnrampStore,
  SANDBOX_NOTICE_VERSION,
} from '../dist/stripe-onramp-sandbox.js';
const owner = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const authSubject = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const otherAuthSubject = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const intent = '33333333-3333-4333-8333-333333333333';
const route = '44444444-4444-4444-8444-444444444444';
const addr = '0x' + '12'.repeat(20);
test('local forward migration, ownership, idempotency and browser denial', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth;
      create table auth.users(id uuid primary key);
      create table public.identity_principals(id uuid primary key);
      create table public.funding_intents(id uuid primary key,owner_id uuid not null references public.identity_principals(id),environment text,asset text,network text,rail text,state text);
      create table public.deposit_routes(id uuid primary key,owner_id uuid not null references public.identity_principals(id),funding_intent_id uuid,environment text,asset text,network text,deposit_address text,status text,memo_or_tag text);
      insert into auth.users values ('${authSubject}'),('${otherAuthSubject}');
      insert into public.identity_principals values ('${owner}'),('${other}');
      insert into funding_intents values ('${intent}','${owner}','test','USDC','BASE','USDC_BASE','authorized');
      insert into deposit_routes values ('${route}','${owner}','${intent}','test','USDC','BASE','${addr}','active',null);`);
    const migration = await readFile(
      new URL(
        '../../../supabase/dev-migrations/20261216130000_sandbox_stripe_onramp_sessions.sql',
        import.meta.url,
      ),
      'utf8',
    );
    // Reproduce an interrupted statement-by-statement migration after the
    // SECURITY DEFINER functions exist but before privileges are revoked.
    // Separate database calls prevent implicit single-query atomicity from
    // hiding a missing explicit outer transaction.
    assert.match(migration, /^(?:--[^\n]*\n)*begin;\n/i);
    assert.match(migration, /\ncommit;\s*$/i);
    const revokeMarker = 'revoke all on function public.reserve_stripe_onramp_sandbox';
    assert.equal(migration.split(revokeMarker).length, 2);
    await db.exec(migration.slice(0, migration.indexOf(revokeMarker)));
    await assert.rejects(db.exec('select 1/0'), /division by zero/i);
    await db.exec('rollback');
    const rolledBack = await db.query(`select
      to_regclass('public.stripe_onramp_sandbox_sessions') as sessions,
      to_regprocedure('public.reserve_stripe_onramp_sandbox(uuid,uuid,text)') as reserve,
      to_regprocedure('public.bind_stripe_onramp_sandbox(uuid,uuid,text)') as bind`);
    assert.deepEqual(rolledBack.rows[0], { sessions: null, reserve: null, bind: null });
    await db.exec(migration);
    for (const role of ['anon', 'authenticated', 'service_role']) {
      for (const rpc of [
        'public.reserve_stripe_onramp_sandbox(uuid,uuid,text)',
        'public.bind_stripe_onramp_sandbox(uuid,uuid,text)',
      ]) {
        const effective = await db.query('select has_function_privilege($1::name,$2::text,\'EXECUTE\') as allowed', [role, rpc]);
        assert.equal(effective.rows[0].allowed, role === 'service_role', `${role}: ${rpc}`);
      }
    }
    const reserve = (o, a) =>
      db.query('select public.reserve_stripe_onramp_sandbox($1,$2,$3)', [o, intent, a]);
    const bind = (o, s) =>
      db.query('select public.bind_stripe_onramp_sandbox($1,$2,$3)', [o, intent, s]);
    await assert.rejects(reserve(other, addr));
    await assert.rejects(reserve(authSubject, addr));
    await assert.rejects(reserve(owner, '0x' + '34'.repeat(20)));
    await reserve(owner, addr);
    await reserve(owner, addr);
    const stored = await db.query('select owner_id from public.stripe_onramp_sandbox_sessions');
    assert.equal(stored.rows[0].owner_id, owner);
    assert.notEqual(stored.rows[0].owner_id, authSubject);
    await assert.rejects(bind(other, 'cos_bad'));
    await bind(owner, 'cos_one');
    await bind(owner, 'cos_one');
    await assert.rejects(bind(owner, 'cos_two'));
    await db.exec("update deposit_routes set status='revoked'");
    await assert.rejects(bind(owner, 'cos_one'));
    await db.exec('set role authenticated');
    await assert.rejects(db.query('select * from public.stripe_onramp_sandbox_sessions'));
    await assert.rejects(reserve(owner, addr));
    await db.exec('reset role');
    assert.equal(
      (await db.query('select count(*)::int as n from stripe_onramp_sandbox_sessions')).rows[0].n,
      1,
    );
  } finally {
    await db.close();
  }
});
function fixture(changes = {}) {
  const calls = [];
  const result = {
    object: 'crypto.onramp_session',
    id: 'cos_test',
    livemode: false,
    status: 'initialized',
    client_secret: 'cos_test_secret_fixture',
    transaction_details: {
      destination_currency: 'usdc',
      destination_network: 'base',
      destination_currencies: ['usdc'],
      destination_networks: ['base'],
      wallet_addresses: { base: addr },
      lock_wallet_address: true,
    },
  };
  const deps = {
    sandboxApproved: true,
    stripeTestKey: 'sk_test_fixture',
    consent: {
      find: async () => ({
        ownerId: owner,
        fundingIntentId: intent,
        environment: 'TEST',
        noticeVersion: SANDBOX_NOTICE_VERSION,
        acceptedAt: '2026-01-01T00:00:00Z',
        revokedAt: null,
        eligibility: 'verified',
      }),
    },
    repository: {
      getFundingIntent: async () => ({
        ownerId: owner,
        id: intent,
        environment: 'TEST',
        asset: 'USDC',
        network: 'BASE',
        rail: 'USDC_BASE',
        state: 'AUTHORIZED',
      }),
      getDepositRoute: async () => ({
        ownerId: owner,
        fundingIntentId: intent,
        asset: 'USDC',
        network: 'BASE',
        status: 'active',
        memoOrTag: null,
        depositAddress: addr,
      }),
    },
    store: {
      findBound: async () => ({
        owner_id: owner,
        funding_intent_id: intent,
        wallet_address: addr,
        environment: 'test',
        stripe_session_id: 'cos_test',
      }),
      reserve: async () => {
        calls.push('reserve');
        return { stripe_session_id: null, created_at: new Date().toISOString() };
      },
      bind: async () => {
        calls.push('bind');
        return { stripe_session_id: 'cos_test' };
      },
    },
    request: async (url, options) => {
      calls.push('provider');
      assert.equal(options.redirect, 'error');
      assert.equal(url, 'https://api.stripe.com/v1/crypto/onramp_sessions');
      assert.equal(options.body.get('wallet_addresses[base]'), addr);
      assert.equal(options.body.get('lock_wallet_address'), 'true');
      return new Response(JSON.stringify({ ...result, ...changes }));
    },
  };
  return { deps, calls };
}
test('session secret only released after durable binding; mode, consent and wallet enforced', async () => {
  const input = { ownerId: owner, fundingIntentId: intent };
  const { deps, calls } = fixture();
  assert.equal(
    (await createSandboxOnrampSession(deps, input)).clientSecret,
    'cos_test_secret_fixture',
  );
  assert.deepEqual(calls, ['reserve', 'provider', 'bind']);
  const denied = fixture();
  await assert.rejects(
    createSandboxOnrampSession({ ...denied.deps, stripeTestKey: 'sk_live_fixture' }, input),
  );
  assert.deepEqual(denied.calls, []);
  await assert.rejects(
    createSandboxOnrampSession(
      { ...denied.deps, consent: { find: async () => null } },
      { ...input, consented: true },
    ),
  );
  assert.deepEqual(denied.calls, []);
  const mismatch = fixture({ livemode: true });
  await assert.rejects(createSandboxOnrampSession(mismatch.deps, input));
  assert.deepEqual(mismatch.calls, ['reserve', 'provider']);
});

const input = { ownerId: owner, fundingIntentId: intent };
const hash = '0x' + 'ab'.repeat(32);
const destinationAllowlistCases = [
  ['expanded networks', { destination_networks: ['base', 'ethereum'] }],
  ['expanded currencies', { destination_currencies: ['usdc', 'eth'] }],
  ['missing networks', { destination_networks: undefined }],
  ['missing currencies', { destination_currencies: undefined }],
  ['malformed currencies', { destination_currencies: 'usdc' }],
  ['malformed networks', { destination_networks: 'base' }],
  ['duplicate network', { destination_networks: ['base', 'base'] }],
  ['duplicate currency', { destination_currencies: ['usdc', 'usdc'] }],
  ['wrong singleton network', { destination_networks: ['ethereum'] }],
  ['wrong singleton currency', { destination_currencies: ['eth'] }],
  ['empty networks', { destination_networks: [] }],
  ['empty currencies', { destination_currencies: [] }],
];

for (const [label, overrides] of destinationAllowlistCases) {
  test(`creation rejects ${label} without binding a session`, async () => {
    const { deps, calls } = fixture({
      transaction_details: {
        destination_currency: 'usdc',
        destination_network: 'base',
        destination_currencies: ['usdc'],
        destination_networks: ['base'],
        wallet_addresses: { base: addr },
        lock_wallet_address: true,
        ...overrides,
      },
    });
    await assert.rejects(createSandboxOnrampSession(deps, input), /provider response invalid/);
    assert.deepEqual(calls, ['reserve', 'provider']);
  });
  test(`resumption rejects ${label} without binding or disclosing a secret`, async () => {
    const { deps, calls } = observation('requires_payment', overrides);
    deps.store.reserve = async () => ({
      stripe_session_id: 'cos_test',
      created_at: new Date().toISOString(),
    });
    await assert.rejects(createSandboxOnrampSession(deps, input), /provider response invalid/);
    assert.deepEqual(calls, ['provider-read']);
  });
  test(`observation rejects ${label} without disclosing delivery evidence`, async () => {
    const { deps, calls } = observation('fulfillment_complete', overrides);
    await assert.rejects(observeSandboxOnrampSession(deps, input), /provider response invalid/);
    assert.deepEqual(calls, ['provider-read']);
  });
}

function observation(status, extra = {}, sessionExtra = {}) {
  const { deps, calls } = fixture();
  deps.request = async (url, options) => {
    assert.equal(url, 'https://api.stripe.com/v1/crypto/onramp_sessions/cos_test');
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    assert.equal(options.body, undefined);
    calls.push('provider-read');
    return new Response(
      JSON.stringify({
        object: 'crypto.onramp_session',
        id: 'cos_test',
        livemode: false,
        status,
        client_secret: 'cos_test_secret_never_return',
        transaction_details: {
          destination_currency: 'usdc',
          destination_network: 'base',
          destination_currencies: ['usdc'],
          destination_networks: ['base'],
          wallet_addresses: { base: addr },
          lock_wallet_address: true,
          destination_amount: '12.345678000000000000',
          transaction_id: hash,
          ...extra,
        },
        ...sessionExtra,
      }),
    );
  };
  return { deps, calls };
}
test('server consent is owner and intent bound, current, test-only and eligibility verified', async () => {
  for (const invalid of [
    { ownerId: other },
    { fundingIntentId: other },
    { environment: 'LIVE' },
    { noticeVersion: 'old' },
    { acceptedAt: 'bad' },
    { acceptedAt: '2999-01-01T00:00:00Z' },
    { revokedAt: '2026-01-02T00:00:00Z' },
    { eligibility: 'restricted' },
    { eligibility: 'unknown' },
  ]) {
    const { deps, calls } = fixture();
    const receipt = await deps.consent.find(owner, intent);
    deps.consent.find = async () => ({ ...receipt, ...invalid });
    await assert.rejects(createSandboxOnrampSession(deps, input), /consent or eligibility/);
    assert.deepEqual(calls, []);
  }
});
test('consent revoked while creating prevents binding and disclosure', async () => {
  const { deps, calls } = fixture();
  const receipt = await deps.consent.find(owner, intent);
  let checks = 0;
  deps.consent.find = async () => (++checks === 1 ? receipt : null);
  await assert.rejects(createSandboxOnrampSession(deps, input), /consent or eligibility/);
  assert.deepEqual(calls, ['reserve', 'provider']);
});
test('all documented statuses remain noncanonical, with exact redacted delivery evidence only on completion', async () => {
  for (const [status, state] of Object.entries({
    initialized: 'AWAITING_CUSTOMER',
    requires_payment: 'AWAITING_PAYMENT',
    fulfillment_processing: 'PROVIDER_PROCESSING',
    fulfillment_complete: 'PROVIDER_REPORTED_DELIVERY',
    rejected: 'PROVIDER_REJECTED',
  })) {
    const { deps, calls } = observation(status);
    const output = await observeSandboxOnrampSession(deps, input);
    assert.equal(output.state, state);
    assert.equal(output.canonical, false);
    assert.equal(output.reconciled, false);
    assert.equal(output.spendabilityEstablished, false);
    assert.equal(output.environment, 'TEST');
    assert.deepEqual(
      output.deliveryEvidence,
      status === 'fulfillment_complete'
        ? { amountAtomic: '12345678', transactionHash: hash }
        : null,
    );
    assert.ok(!JSON.stringify(output).includes('secret'));
    assert.deepEqual(calls, ['provider-read']);
  }
});
test('incomplete, invalid or overprecision delivery evidence is unknown, never a balance', async () => {
  for (const extra of [
    { destination_amount: '0.0000001' },
    { destination_amount: 2 },
    { destination_amount: '0' },
    { destination_amount: '1e2' },
    { transaction_id: null },
    { transaction_id: 'bad' },
    { transaction_id: '0x' + '0'.repeat(64) },
  ]) {
    const { deps } = observation('fulfillment_complete', extra);
    assert.equal((await observeSandboxOnrampSession(deps, input)).deliveryEvidence, null);
  }
});
test('unbound, cross-owner, cross-intent or mismatched routes stop before external read', async () => {
  for (const invalid of [
    null,
    { owner_id: other },
    { funding_intent_id: other },
    { wallet_address: '0x' + '34'.repeat(20) },
    { environment: 'live' },
    { stripe_session_id: 'cos_bad/other' },
  ]) {
    const { deps, calls } = observation('initialized');
    const original = await deps.store.findBound(owner, intent);
    deps.store.findBound = async () => (invalid === null ? null : { ...original, ...invalid });
    await assert.rejects(observeSandboxOnrampSession(deps, input));
    assert.deepEqual(calls, []);
  }
});
test('mode, object, session, unknown status or provider destination mismatches reject', async () => {
  for (const [status, extra, sessionExtra] of [
    ['future', {}, {}],
    ['initialized', { lock_wallet_address: false }, {}],
    ['initialized', { destination_currency: 'eth' }, {}],
    ['initialized', { destination_network: 'ethereum' }, {}],
    ['initialized', { wallet_addresses: { base: '0x' + '34'.repeat(20) } }, {}],
    ['initialized', {}, { livemode: true }],
    ['initialized', {}, { id: 'cos_other' }],
    ['initialized', {}, { object: 'other' }],
  ]) {
    const { deps } = observation(status, extra, sessionExtra);
    await assert.rejects(observeSandboxOnrampSession(deps, input));
  }
});
test('read-only bound lookup filters exact owner, intent and test mode; denies invalid keys and duplicates', async () => {
  let calls = 0;
  const row = {
    owner_id: owner,
    funding_intent_id: intent,
    wallet_address: addr,
    environment: 'test',
    stripe_session_id: 'cos_test',
  };
  const store = new SupabaseSandboxOnrampStore(
    'https://local.invalid',
    'sb_secret_fixture',
    async (url, options) => {
      calls++;
      assert.equal(url.origin, 'https://local.invalid');
      assert.equal(url.searchParams.get('owner_id'), 'eq.' + owner);
      assert.equal(url.searchParams.get('funding_intent_id'), 'eq.' + intent);
      assert.equal(url.searchParams.get('environment'), 'eq.test');
      assert.equal(options.method, undefined);
      assert.equal(options.headers.apikey, 'sb_secret_fixture');
      return new Response(JSON.stringify(calls === 1 ? [row] : [row, row]));
    },
  );
  assert.deepEqual(await store.findBound(owner, intent), row);
  await assert.rejects(store.findBound(owner, intent));
  await assert.rejects(store.findBound('wrong', intent));
  assert.equal(calls, 2);
});

test('unresolved expired reservation prevents provider creation, while bound session replay uses GET', async () => {
  const expired = fixture();
  expired.deps.store.reserve = async () => ({
    stripe_session_id: null,
    created_at: '2000-01-01T00:00:00Z',
  });
  await assert.rejects(createSandboxOnrampSession(expired.deps, input), /expired/);
  assert.deepEqual(expired.calls, []);
  const { deps, calls } = observation('initialized');
  deps.store.reserve = async () => ({
    stripe_session_id: 'cos_test',
    created_at: '2000-01-01T00:00:00Z',
  });
  const result = await createSandboxOnrampSession(deps, input);
  assert.equal(result.sessionId, 'cos_test');
  assert.deepEqual(calls, ['provider-read', 'bind']);
});

test('observation denies disclosure after consent revocation or route change', async () => {
  const revoked = observation('fulfillment_complete');
  const receipt = await revoked.deps.consent.find(owner, intent);
  let checks = 0;
  revoked.deps.consent.find = async () => (++checks === 1 ? receipt : null);
  await assert.rejects(observeSandboxOnrampSession(revoked.deps, input), /consent/);
  const changed = observation('fulfillment_complete');
  const current = await changed.deps.repository.getDepositRoute(owner, intent);
  let reads = 0;
  changed.deps.repository.getDepositRoute = async () =>
    ++reads === 1 ? current : { ...current, depositAddress: '0x' + '34'.repeat(20) };
  await assert.rejects(observeSandboxOnrampSession(changed.deps, input), /route changed/);
});
