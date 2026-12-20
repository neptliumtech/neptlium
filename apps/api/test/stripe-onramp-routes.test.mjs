import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { loadConfig } from '../dist/config.js';
import { handleSandboxOnrampRoute } from '../dist/stripe-onramp-routes.js';
import { SupabaseSandboxOnrampConsentStore } from '../dist/stripe-onramp-consent.js';

const owner = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const authSubject = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const otherAuthSubject = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const intent = '33333333-3333-4333-8333-333333333333';
const route = '44444444-4444-4444-8444-444444444444';
const address = '0x' + '12'.repeat(20);
const config = {
  NODE_ENV: 'production',
  VERCEL_ENV: 'preview',
  VERCEL_TARGET_ENV: 'preview',
  STRIPE_WEBHOOK_ENVIRONMENT: 'test',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture',
  API_ALLOWED_ORIGINS: 'https://neptlium-app-fixture.vercel.app',
  SUPABASE_URL: 'https://ntbaoylcrwkowqqvzkno.supabase.co',
  SUPABASE_SECRET_KEY: 'sb_secret_fixture',
  STRIPE_ONRAMP_SECRET_KEY: 'rk_test_fixture',
  ENABLE_STRIPE_ONRAMP_SANDBOX_SESSIONS: 'true',
};
const context = {
  method: 'POST',
  path: '/v1/funding/intents/' + intent + '/onramp',
  body: {},
  query: new URLSearchParams(),
};
const receipt = {
  owner_id: owner,
  funding_intent_id: intent,
  notice_version: 'stripe-onramp-test-v1',
  accepted_at: '2026-01-01T00:00:00Z',
  revoked_at: null,
};
const repository = {
  getFundingIntent: async (o, i) => ({
    ownerId: o,
    id: i,
    environment: 'TEST',
    asset: 'USDC',
    network: 'BASE',
    rail: 'USDC_BASE',
    state: 'AUTHORIZED',
  }),
  getDepositRoute: async (o, i) => ({
    ownerId: o,
    fundingIntentId: i,
    asset: 'USDC',
    network: 'BASE',
    depositAddress: address,
    status: 'active',
    memoOrTag: null,
  }),
};
const deny = async () => assert.fail('unexpected storage/provider request');
async function invoke(ctx = context, override = {}, request = deny, ownerId = async () => owner) {
  return handleSandboxOnrampRoute(ctx, {
    config: loadConfig({ ...config, ...override }),
    repository,
    ownerId,
    request,
  });
}
test('session endpoint requires authenticated owner and isolated TEST configuration', async () => {
  await assert.rejects(
    invoke(context, {}, deny, async () => {
      throw new Error('auth required');
    }),
    /auth required/,
  );
  for (const override of [
    { VERCEL_ENV: 'production', VERCEL_TARGET_ENV: 'production' },
    { VERCEL_ENV: undefined, VERCEL_TARGET_ENV: undefined, NODE_ENV: 'test' },
    { VERCEL_ENV: undefined, VERCEL_TARGET_ENV: undefined, NODE_ENV: 'preview' },
    { VERCEL_TARGET_ENV: undefined },
    { VERCEL_TARGET_ENV: 'development' },
    { VERCEL_TARGET_ENV: 'custom-staging' },
    { STRIPE_WEBHOOK_ENVIRONMENT: undefined },
    { ENABLE_STRIPE_ONRAMP_SANDBOX_SESSIONS: 'false' },
    { STRIPE_ONRAMP_SECRET_KEY: 'rk_live_fixture' },
  ])
    await assert.rejects(invoke(context, override), (err) => err.status === 503);
  await assert.rejects(
    invoke(context, { SUPABASE_URL: 'https://production.example' }),
    /Vercel Preview requires the Dev Supabase URL/,
  );
  await assert.rejects(
    invoke(context, { STRIPE_WEBHOOK_ENVIRONMENT: 'live' }),
    /Vercel Preview cannot enable live financial providers/,
  );
});
test('rejects client overrides and absent or foreign durable receipts without provider calls', async () => {
  await assert.rejects(
    invoke({ ...context, body: { owner_id: other } }),
    (err) => err.status === 422,
  );
  await assert.rejects(
    invoke({ ...context, query: new URLSearchParams('wallet_address=evil') }),
    (err) => err.status === 422,
  );
  for (const rows of [[], [{ ...receipt, owner_id: other }]]) {
    await assert.rejects(
      invoke(context, {}, async (url) => {
        assert.equal(url.pathname, '/rest/v1/rpc/get_stripe_onramp_test_consent');
        return Response.json(rows);
      }),
      (err) => err.status === 503,
    );
  }
});
test('valid owner-bound session created only after receipt and durable binding; no raw provider error leaks', async () => {
  const calls = [];
  const result = await invoke(context, {}, async (raw, options) => {
    const url = new URL(raw);
    assert.equal(options.redirect, 'error');
    calls.push(url.pathname);
    if (url.pathname.endsWith('/get_stripe_onramp_test_consent')) {
      assert.deepEqual(JSON.parse(options.body), { p_owner: owner, p_intent: intent });
      return Response.json([receipt]);
    }
    if (url.pathname.endsWith('/reserve_stripe_onramp_sandbox'))
      return Response.json({ stripe_session_id: null, created_at: new Date().toISOString() });
    if (url.hostname === 'api.stripe.com') {
      assert.equal(options.body.get('wallet_addresses[base]'), address);
      assert.equal(options.body.get('lock_wallet_address'), 'true');
      return Response.json({
        id: 'cos_fixture',
        object: 'crypto.onramp_session',
        livemode: false,
        status: 'initialized',
        client_secret: 'cos_fixture_secret_fixture',
        transaction_details: {
          destination_currency: 'usdc',
          destination_network: 'base',
          destination_currencies: ['usdc'],
          destination_networks: ['base'],
          wallet_addresses: { base: address },
          lock_wallet_address: true,
        },
      });
    }
    if (url.pathname.endsWith('/bind_stripe_onramp_sandbox'))
      return Response.json({ stripe_session_id: 'cos_fixture' });
    assert.fail('unexpected request');
  });
  assert.equal(result.data.sessionId, 'cos_fixture');
  assert.equal(result.data.clientSecret, 'cos_fixture_secret_fixture');
  assert.ok(
    calls.indexOf('/v1/crypto/onramp_sessions') >
      calls.indexOf('/rest/v1/rpc/reserve_stripe_onramp_sandbox'),
  );
  assert.equal(calls.at(-1), '/rest/v1/rpc/get_stripe_onramp_test_consent');
  await assert.rejects(
    invoke(context, {}, async () => {
      throw new Error('private provider payload');
    }),
    (err) => err.status === 503 && !err.message.includes('private'),
  );
});
test('consent store rejects wrong owner even when persistence response claims success', async () => {
  const store = new SupabaseSandboxOnrampConsentStore(
    config.SUPABASE_URL,
    config.SUPABASE_SECRET_KEY,
    async () => Response.json([{ ...receipt, owner_id: other }]),
  );
  await assert.rejects(store.find(owner, intent), /Invalid Onramp consent receipt/);
});
test('unapplied TEST session and receipt SQL is excluded from canonical migrations', async () => {
  for (const name of [
    '20261216130000_sandbox_stripe_onramp_sessions.sql',
    '20261216150000_stripe_onramp_sandbox_consent.sql',
  ]) {
    const dev = new URL('../../../supabase/dev-migrations/' + name, import.meta.url);
    const canonical = new URL('../../../supabase/migrations/' + name, import.meta.url);
    assert.ok((await readFile(dev, 'utf8')).length > 0);
    await assert.rejects(readFile(canonical), (err) => err.code === 'ENOENT');
  }
});
test('consent migration atomically activates the runtime without granting operator authority', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create role authenticator noinherit; grant anon,authenticated,service_role to authenticator; create schema auth;
    create table auth.users(id uuid primary key);
    create table public.identity_principals(id uuid primary key);
    create table public.funding_intents(id uuid primary key,owner_id uuid not null references public.identity_principals(id),environment text,asset text,network text,rail text,state text);
    create table public.deposit_routes(id uuid primary key,owner_id uuid not null references public.identity_principals(id),funding_intent_id uuid,environment text,asset text,network text,deposit_address text,status text,memo_or_tag text);
    insert into auth.users values ('${authSubject}'),('${otherAuthSubject}');
    insert into public.identity_principals values ('${owner}'),('${other}');
    insert into funding_intents values ('${intent}','${owner}','test','USDC','BASE','USDC_BASE','authorized');
    insert into deposit_routes values ('${route}','${owner}','${intent}','test','USDC','BASE','${address}','active',null);`);
    await db.exec(
      await readFile(
        new URL(
          '../../../supabase/dev-migrations/20261216130000_sandbox_stripe_onramp_sessions.sql',
          import.meta.url,
        ),
        'utf8',
      ),
    );
    const passage = await readFile(
      new URL('../../../supabase/dev-migrations/20261216150000_stripe_onramp_sandbox_consent.sql', import.meta.url),
      'utf8',
    );
    assert.match(passage, /^(?:--[^\n]*\n)*begin;\n/i);
    assert.match(passage, /\ncommit;\s*$/i);
    const operator = 'neptlium_onramp_test_operator';
    const reserve = (o = owner, a = address) =>
      db.query('select public.reserve_stripe_onramp_sandbox($1,$2,$3)', [o, intent, a]);
    const bind = (o = owner, s = 'cos_fixture') =>
      db.query('select public.bind_stripe_onramp_sandbox($1,$2,$3)', [o, intent, s]);
    const consent = (evidence = 'consent_ref') =>
      db.query(
        "select public.record_stripe_onramp_test_consent($1,$2,'stripe-onramp-test-v1',$3)",
        [owner, intent, evidence],
      );
    const eligibility = (o = owner) =>
      db.query(
        "select public.record_stripe_onramp_test_eligibility($1,$2,'eligible_ref',now()+interval '1 hour')",
        [o, intent],
      );
    const revoke = () =>
      db.query('select public.revoke_stripe_onramp_test_consent($1,$2)', [owner, intent]);
    const find = (o = owner) =>
      db.query('select * from public.get_stripe_onramp_test_consent($1,$2)', [o, intent]);
    const assertStillInert = async () => {
      const rolledBack = await db.query(`select
        to_regclass('public.stripe_onramp_sandbox_eligibility') as eligibility,
        to_regclass('public.stripe_onramp_sandbox_consent') as consent,
        to_regprocedure('public.get_stripe_onramp_test_consent(uuid,uuid)') as receipt,
        to_regprocedure('public.record_stripe_onramp_test_eligibility(uuid,uuid,text,timestamptz)') as approval,
        to_regprocedure('public.record_stripe_onramp_test_consent(uuid,uuid,text,text)') as acceptance,
        to_regprocedure('public.revoke_stripe_onramp_test_consent(uuid,uuid)') as revoke`);
      assert.deepEqual(rolledBack.rows[0], {
        eligibility: null, consent: null, receipt: null, approval: null, acceptance: null, revoke: null,
      });
      await assert.rejects(reserve(), /onramp consent migration required/);
      await assert.rejects(bind(), /onramp consent migration required/);
      await db.exec('set role service_role');
      await assert.rejects(reserve(), /permission denied/);
      await assert.rejects(bind(), /permission denied/);
      await assert.rejects(db.query('select * from public.stripe_onramp_sandbox_sessions'), /permission denied/);
      await db.exec('reset role');
    };
    const rejectUnsafeOperator = async () => {
      await assert.rejects(db.exec(passage), /operator ACL target is absent or unsafe/);
      await db.exec('rollback');
      await assertStillInert();
    };
    await assertStillInert();
    // The application migration neither creates the operator target nor
    // associates it with a login/runtime. Provision only in this local fixture.
    await rejectUnsafeOperator();
    await db.exec('create role ' + operator + ' login noinherit');
    await rejectUnsafeOperator();
    await db.exec('alter role ' + operator + ' nologin');
    await db.exec('grant ' + operator + ' to service_role');
    await rejectUnsafeOperator();
    await db.exec('revoke ' + operator + ' from service_role');
    await db.exec('grant select on public.funding_intents to ' + operator);
    await rejectUnsafeOperator();
    await db.exec('revoke select on public.funding_intents from ' + operator);

    // Unlisted roles have no place in the direct ACLs of newly created
    // evidence objects or in the ACLs carried over from the inert first stage.
    await db.exec('create role unexpected_acl');
    const rejectUnsafeAcl = async () => {
      await assert.rejects(db.exec(passage), /unsafe Onramp runtime or operator ACL/);
      await db.exec('rollback');
      await assertStillInert();
    };
    for (const privilege of ['execute on functions', 'select on tables']) {
      await db.exec('alter default privileges grant ' + privilege + ' to unexpected_acl');
      await rejectUnsafeAcl();
      await db.exec('alter default privileges revoke ' + privilege + ' from unexpected_acl');
    }
    await db.exec('grant execute on function public.reserve_stripe_onramp_sandbox(uuid,uuid,text) to unexpected_acl');
    await rejectUnsafeAcl();
    await db.exec('revoke execute on function public.reserve_stripe_onramp_sandbox(uuid,uuid,text) from unexpected_acl');
    await db.exec('grant update on public.stripe_onramp_sandbox_sessions to unexpected_acl');
    await rejectUnsafeAcl();
    await db.exec('revoke update on public.stripe_onramp_sandbox_sessions from unexpected_acl');
    await db.exec('grant update(stripe_session_id) on public.stripe_onramp_sandbox_sessions to service_role');
    const column = await db.query("select has_column_privilege('service_role','public.stripe_onramp_sandbox_sessions','stripe_session_id','UPDATE') as col, has_table_privilege('service_role','public.stripe_onramp_sandbox_sessions','UPDATE') as relation");
    assert.deepEqual(column.rows[0], { col: true, relation: false });
    await rejectUnsafeAcl();
    await db.exec('revoke update(stripe_session_id) on public.stripe_onramp_sandbox_sessions from service_role');
    await db.exec('grant service_role to anon with inherit false, set true');
    await rejectUnsafeAcl();
    await db.exec('revoke service_role from anon');
    // A service role with no starting-context access must not be able to
    // switch into the owner context or an intermediate role inheriting it.
    await db.exec('grant postgres to service_role with inherit false, set true');
    const ownerPath = await db.query("select pg_has_role('service_role','postgres','USAGE') as inherited, pg_has_role('service_role','postgres','SET') as assumable");
    assert.deepEqual(ownerPath.rows[0], { inherited: false, assumable: true });
    await rejectUnsafeAcl();
    await db.exec('revoke postgres from service_role');
    await db.exec('create role intermediate_owner_acl; grant postgres to intermediate_owner_acl with inherit true, set false; grant intermediate_owner_acl to service_role with inherit false, set true');
    const intermediate = await db.query(`select
      pg_has_role('service_role','postgres','USAGE') as owner_inherited,
      pg_has_role('service_role','postgres','SET') as owner_assumable,
      pg_has_role('service_role','intermediate_owner_acl','SET') as intermediate_assumable,
      has_table_privilege('intermediate_owner_acl','public.stripe_onramp_sandbox_sessions','UPDATE') as intermediate_write`);
    assert.deepEqual(intermediate.rows[0], {
      owner_inherited: false, owner_assumable: false, intermediate_assumable: true, intermediate_write: true,
    });
    await rejectUnsafeAcl();
    await db.exec('revoke intermediate_owner_acl from service_role; revoke postgres from intermediate_owner_acl');

    // Interrupt after the new bodies and grants exist but before COMMIT. The
    // first migration must remain intact and inert, not partially activated.
    await db.exec(passage.slice(0, passage.lastIndexOf('\ncommit;')));
    await assert.rejects(db.exec('select 1/0'), /division by zero/i);
    await db.exec('rollback');
    await assertStillInert();
    await db.exec(passage);
    const flags = await db.query(`select rolcanlogin,rolinherit,rolsuper,rolcreaterole,
      rolcreatedb,rolreplication,rolbypassrls from pg_roles where rolname=$1`, [operator]);
    assert.ok(Object.values(flags.rows[0]).every(v => v === false));
    const members = await db.query(`select count(*)::int as n from pg_auth_members m
      join pg_roles p on p.oid=m.roleid or p.oid=m.member where p.rolname=$1`, [operator]);
    assert.equal(members.rows[0].n, 0);

    const operatorRpcs = [
      'public.record_stripe_onramp_test_eligibility(uuid,uuid,text,timestamptz)',
      'public.record_stripe_onramp_test_consent(uuid,uuid,text,text)',
      'public.revoke_stripe_onramp_test_consent(uuid,uuid)',
    ];
    const runtimeRpcs = [
      'public.reserve_stripe_onramp_sandbox(uuid,uuid,text)',
      'public.bind_stripe_onramp_sandbox(uuid,uuid,text)',
      'public.get_stripe_onramp_test_consent(uuid,uuid)',
    ];
    for (const role of ['anon', 'authenticated', 'authenticator', 'service_role', operator]) {
      for (const rpc of [...operatorRpcs, ...runtimeRpcs]) {
        const acl = await db.query("select has_function_privilege($1::name,$2::text,'EXECUTE') as allowed", [role, rpc]);
        assert.equal(acl.rows[0].allowed,
          (role === operator && operatorRpcs.includes(rpc)) ||
          (role === 'service_role' && runtimeRpcs.includes(rpc)), `${role}: ${rpc}`);
      }
      for (const table of ['stripe_onramp_sandbox_eligibility','stripe_onramp_sandbox_consent','stripe_onramp_sandbox_sessions']) {
        const acl = await db.query(
          "select has_table_privilege($1::name,$2::text,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as allowed",
          [role, 'public.' + table],
        );
        assert.equal(acl.rows[0].allowed, role === 'service_role' && table === 'stripe_onramp_sandbox_sessions');
      }
    }

    await db.exec('set role service_role');
    await assert.rejects(eligibility(), /permission denied/);
    await assert.rejects(consent(), /permission denied/);
    await assert.rejects(revoke(), /permission denied/);
    await assert.rejects(reserve(), /consent or eligibility unavailable/);
    await db.exec('reset role; set role ' + operator);
    await assert.rejects(consent(), /eligibility unavailable/);
    await assert.rejects(eligibility(other));
    await assert.rejects(eligibility(authSubject));
    await eligibility();
    await assert.rejects(consent('eligible_ref'), /distinct consent evidence required/);
    await assert.rejects(find(), /permission denied/);
    await assert.rejects(reserve(), /permission denied/);
    await assert.rejects(bind(), /permission denied/);
    await assert.rejects(db.query('select * from public.stripe_onramp_sandbox_eligibility'), /permission denied/);
    await db.exec('reset role; set role service_role');
    assert.equal((await find()).rows.length, 0);
    await assert.rejects(reserve(), /consent or eligibility unavailable/);
    await db.exec('reset role; set role ' + operator);
    await consent();
    await assert.rejects(eligibility());
    await assert.rejects(consent());
    await db.exec('reset role; set role service_role');
    assert.equal((await find()).rows.length, 1);
    await assert.rejects(reserve(other));
    await assert.rejects(reserve(authSubject));
    await assert.rejects(reserve(owner, '0x' + '34'.repeat(20)));
    await reserve();
    await reserve();
    const stored = await db.query('select owner_id from public.stripe_onramp_sandbox_sessions');
    assert.equal(stored.rows.length, 1);
    assert.equal(stored.rows[0].owner_id, owner);
    assert.notEqual(stored.rows[0].owner_id, authSubject);
    await assert.rejects(bind(other, 'cos_bad'));
    await bind();
    await bind();
    await assert.rejects(bind(owner, 'cos_two'));
    assert.equal((await find(other)).rows.length, 0);
    assert.equal((await find(authSubject)).rows.length, 0);
    assert.equal((await find()).rows[0].owner_id, owner);
    await assert.rejects(eligibility(), /permission denied/);
    await assert.rejects(consent(), /permission denied/);
    await assert.rejects(revoke(), /permission denied/);
    await assert.rejects(db.query('select * from public.stripe_onramp_sandbox_consent'), /permission denied/);

    await db.exec('reset role');
    await db.query('update deposit_routes set deposit_address=$1 where id=$2', ['0x' + '33'.repeat(20), route]);
    await db.exec('set role service_role');
    assert.equal((await find()).rows.length, 0);
    await assert.rejects(bind());
    await db.exec('reset role');
    await db.query('update deposit_routes set deposit_address=$1 where id=$2', [address, route]);
    await db.exec("update deposit_routes set status='revoked'; set role service_role");
    await assert.rejects(bind());
    await db.exec("reset role; update deposit_routes set status='active'; set role " + operator);
    await revoke();
    await db.exec('reset role; set role service_role');
    assert.equal((await find()).rows.length, 0);
    await assert.rejects(reserve());
    await assert.rejects(bind());
    await db.exec('reset role; set role ' + operator);
    await assert.rejects(consent());
    for (const role of ['authenticated','anon','authenticator']) {
      await db.exec('reset role; set role ' + role);
      await assert.rejects(find(), /permission denied/);
      await assert.rejects(eligibility(), /permission denied/);
      await assert.rejects(consent(), /permission denied/);
      await assert.rejects(revoke(), /permission denied/);
      await assert.rejects(reserve(), /permission denied/);
    }
    await db.exec('reset role');
  } finally {
    await db.close();
  }
});

test('status endpoint returns noncanonical state only and strips provider credentials', async () => {
  const result = await invoke({ ...context, method: 'GET' }, {}, async (raw) => {
    const url = new URL(raw);
    if (url.pathname.endsWith('/get_stripe_onramp_test_consent')) return Response.json([receipt]);
    if (url.pathname.endsWith('/stripe_onramp_sandbox_sessions'))
      return Response.json([
        {
          owner_id: owner,
          funding_intent_id: intent,
          wallet_address: address,
          environment: 'test',
          stripe_session_id: 'cos_fixture',
        },
      ]);
    if (url.hostname === 'api.stripe.com')
      return Response.json({
        id: 'cos_fixture',
        object: 'crypto.onramp_session',
        livemode: false,
        status: 'requires_payment',
        client_secret: 'cos_fixture_secret_fixture',
        transaction_details: {
          destination_currency: 'usdc',
          destination_network: 'base',
          destination_currencies: ['usdc'],
          destination_networks: ['base'],
          wallet_addresses: { base: address },
          lock_wallet_address: true,
        },
      });
    assert.fail('unexpected request');
  });
  assert.equal(result.data.state, 'AWAITING_PAYMENT');
  assert.equal(result.data.canonical, false);
  assert.equal(result.data.reconciled, false);
  assert.equal(Object.hasOwn(result.data, 'clientSecret'), false);
});

test('bound pending-payment session resumes via GET without creating a second purchase', async () => {
  const result = await invoke(context, {}, async (raw, options) => {
    const url = new URL(raw);
    if (url.pathname.endsWith('/get_stripe_onramp_test_consent')) return Response.json([receipt]);
    if (url.pathname.endsWith('/reserve_stripe_onramp_sandbox'))
      return Response.json({
        stripe_session_id: 'cos_fixture',
        created_at: new Date().toISOString(),
      });
    if (url.hostname === 'api.stripe.com') {
      assert.equal(options.method, 'GET');
      assert.equal(url.pathname, '/v1/crypto/onramp_sessions/cos_fixture');
      return Response.json({
        id: 'cos_fixture',
        object: 'crypto.onramp_session',
        livemode: false,
        status: 'requires_payment',
        client_secret: 'cos_fixture_secret_fixture',
        transaction_details: {
          destination_currency: 'usdc',
          destination_network: 'base',
          destination_currencies: ['usdc'],
          destination_networks: ['base'],
          wallet_addresses: { base: address },
          lock_wallet_address: true,
        },
      });
    }
    if (url.pathname.endsWith('/bind_stripe_onramp_sandbox'))
      return Response.json({ stripe_session_id: 'cos_fixture' });
    assert.fail('unexpected request');
  });
  assert.equal(result.data.sessionId, 'cos_fixture');
});
