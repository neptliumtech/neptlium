import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectStripeSubscription } from '../dist/stripe-subscription-reconciliation.js';
const id = '11111111-1111-4111-8111-111111111111';
function fixture({ provider = {}, status = 'active', changed = false, duplicate = false } = {}) {
  const calls = [];
  const config = {
    environment: 'test',
    stripeKey: 'rk_test_fixture',
    serviceKey: 'fixture',
    supabaseUrl: 'https://ntbaoylcrwkowqqvzkno.supabase.co',
    request: async (url, options) => {
      calls.push([url.href, options]);
      if (url.host === 'api.stripe.com')
        return Response.json({
          object: 'subscription',
          id: 'sub_fixture',
          customer: 'cus_fixture',
          livemode: false,
          status: 'canceled',
          ...provider,
        });
      const row = {
        subscription_row_id: id,
        environment: 'test',
        subscription_id: 'sub_fixture',
        customer_id: 'cus_fixture',
        subscriptions: {
          id,
          stripe_customer_id: 'cus_fixture',
          stripe_subscription_id: 'sub_fixture',
          stripe_provider_status: status,
          stripe_last_event_id: changed && calls.length > 1 ? 'evt_next' : 'evt_original',
          stripe_last_event_created: 100,
        },
      };
      return Response.json(duplicate ? [row, row] : [row]);
    },
  };
  return { config, calls };
}
test('subscription investigation separates drift, missing status and agreement without posting', async () => {
  for (const [status, comparison] of [
    ['active', 'diverged'],
    [null, 'uninitialized'],
    ['canceled', 'matched'],
  ]) {
    const { config, calls } = fixture({ status });
    assert.deepEqual(await inspectStripeSubscription(config, id), {
      recordedStatus: status,
      providerStatus: 'canceled',
      comparison,
      canonicalMutation: false,
    });
    assert.equal(calls.length, 3);
    assert.equal(calls[1][0], 'https://api.stripe.com/v1/subscriptions/sub_fixture');
    assert.deepEqual(calls[1][1].headers, { Authorization: 'Bearer rk_test_fixture' });
    assert.ok(calls.every(([, opts]) => opts.method === 'GET' && opts.redirect === 'error'));
  }
});
test('wrong mode, customer, subscription and unsupported state cannot reconcile', async () => {
  for (const provider of [
    { livemode: true },
    { customer: 'cus_other' },
    { id: 'sub_other' },
    { status: 'unknown' },
  ])
    await assert.rejects(
      inspectStripeSubscription(fixture({ provider }).config, id),
      /evidence mismatch/,
    );
});
test('duplicate binding stops before Stripe, concurrent same-second event invalidates read', async () => {
  const { config, calls } = fixture({ duplicate: true });
  await assert.rejects(inspectStripeSubscription(config, id), /binding/);
  assert.equal(calls.length, 1);
  await assert.rejects(inspectStripeSubscription(fixture({ changed: true }).config, id), /changed/);
});

test('wrong database or key scope stops subscription inspection before any request', async () => {
  const { config, calls } = fixture();
  for (const patch of [
    { environment: 'live', stripeKey: 'rk_live_fixture' },
    { stripeKey: 'rk_live_fixture' },
    { supabaseUrl: 'https://udghxwlhztwxvkjaefjh.supabase.co' },
    { supabaseUrl: 'https://example.invalid' },
  ]) {
    await assert.rejects(inspectStripeSubscription({ ...config, ...patch }, id));
  }
  assert.equal(calls.length, 0);
});

import { runStripeReconciliation } from '../stripe-reconcile.mjs';
import { spawnSync } from 'node:child_process';

const operator = {
  STRIPE_RECONCILIATION_ROW_ID: id,
  STRIPE_RECONCILIATION_KEY: 'rk_test_fixture',
  STRIPE_WEBHOOK_ENVIRONMENT: 'test',
  SUPABASE_SECRET_KEY: 'sb_secret_fixture',
  SUPABASE_URL: 'https://ntbaoylcrwkowqqvzkno.supabase.co',
};

test('operator requires explicit isolated target, restricted key and matching project', async () => {
  const { config, calls } = fixture();
  for (const [args, override] of [
    [[], {}],
    [['--live'], {}],
    [['--test', 'extra'], {}],
    [['--test'], { STRIPE_RECONCILIATION_KEY: 'sk_test_fixture' }],
    [['--test'], { VERCEL_ENV: 'production' }],
    [['--test'], { SUPABASE_URL: 'https://udghxwlhztwxvkjaefjh.supabase.co' }],
    [
      ['--live'],
      { STRIPE_RECONCILIATION_KEY: 'rk_live_fixture', STRIPE_WEBHOOK_ENVIRONMENT: 'live' },
    ],
  ]) {
    assert.equal(
      (await runStripeReconciliation(args, { ...operator, ...override }, config.request)).exitCode,
      1,
    );
  }
  assert.equal(calls.length, 0);
});

test('operator reports only status evidence and separates attention from availability', async () => {
  for (const [status, code] of [
    ['active', 2],
    [null, 2],
    ['canceled', 0],
  ]) {
    const { config, calls } = fixture({ status });
    const result = await runStripeReconciliation(['--test'], operator, config.request);
    assert.equal(result.exitCode, code);
    assert.equal(result.output.providerStatus, 'canceled');
    assert.doesNotMatch(JSON.stringify(result), /fixture|11111111/);
    assert.ok(calls.every(([, options]) => options.method === 'GET'));
  }
  const failed = await runStripeReconciliation(['--test'], operator, async () => {
    throw new Error(operator.SUPABASE_SECRET_KEY);
  });
  assert.deepEqual(failed, {
    exitCode: 1,
    output: { comparison: 'unavailable', canonicalMutation: false },
  });
});

test('CLI fails closed without target and never prints its environment', () => {
  const child = spawnSync(process.execPath, ['stripe-reconcile.mjs'], {
    cwd: new URL('../', import.meta.url),
    env: operator,
    encoding: 'utf8',
  });
  assert.equal(child.status, 1);
  assert.equal(child.stderr, '');
  assert.deepEqual(JSON.parse(child.stdout), {
    comparison: 'unavailable',
    canonicalMutation: false,
  });
});
