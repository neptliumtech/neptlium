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
