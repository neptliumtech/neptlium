import test from 'node:test';
import assert from 'node:assert/strict';
import { membershipCatalog } from '../dist/membership-catalog.js';
import { STRIPE_INGRESS_EVENT_TYPES } from '../dist/stripe-webhook.js';
import { executeAlchemyRecovery } from '../dist/alchemy-recovery-serverless.js';
import { recoverWebhooks, SupabaseFencedWebhookStore } from '../dist/webhook-assurance.js';
import { validateAlchemyEnvelope } from '../dist/alchemy-observation.js';
import { buildApp } from '../dist/app.js';
import { loadConfig } from '../dist/config.js';

const secret = 'fixture-not-a-real-secret-123456789';
const auth = 'Bearer ' + secret;
test('the approved annual catalog is read-only and no plan is purchasable', async () => {
  assert.deepEqual(
    membershipCatalog.plans.map((p) => [p.id, p.priceMinor]),
    [
      ['essential', 0],
      ['premium', 60000],
      ['private', 150000],
      ['signature', 250000],
      ['institutional', null],
    ],
  );
  assert.ok(membershipCatalog.plans.every((p) => !p.purchaseEnabled));
  const app = await buildApp({ config: loadConfig({ NODE_ENV: 'test' }) });
  const r = await app.inject({ method: 'GET', url: '/v1/billing/plans' });
  assert.equal(r.statusCode, 200);
  assert.deepEqual(r.json(), membershipCatalog);
});
test('Stripe endpoint supported event contract is exactly the verified four subscriptions', () => {
  assert.deepEqual(STRIPE_INGRESS_EVENT_TYPES, [
    'checkout.session.completed',
    'invoice.paid',
    'customer.subscription.updated',
    'customer.subscription.deleted',
  ]);
});
test('Alchemy notification format rejects the legacy GRAPHQL type and accepts address activity', () => {
  const payload = {
    webhookId: 'wh_fixture',
    id: 'evt_fixture',
    createdAt: '2026-12-06T00:00:00Z',
    type: 'ADDRESS_ACTIVITY',
    event: { network: 'BASE_MAINNET', activity: [] },
  };
  const binding = { webhookId: 'wh_fixture', environment: 'production' };
  assert.equal(validateAlchemyEnvelope(payload, binding).id, 'evt_fixture');
  assert.throws(() => validateAlchemyEnvelope({ ...payload, type: 'GRAPHQL' }, binding));
});
test('scheduled recovery fails closed on wrong secret, method, disabled, or missing binding', async () => {
  const noRecovery = async () => assert.fail('unexpected recovery');
  assert.equal(
    (await executeAlchemyRecovery('POST', auth, { CRON_SECRET: secret }, noRecovery)).status,
    405,
  );
  assert.equal(
    (await executeAlchemyRecovery('GET', 'Bearer wrong', { CRON_SECRET: secret }, noRecovery))
      .status,
    401,
  );
  assert.equal(
    (await executeAlchemyRecovery('GET', auth, { CRON_SECRET: secret }, noRecovery)).body.status,
    'disabled',
  );
  assert.equal(
    (
      await executeAlchemyRecovery(
        'GET',
        auth,
        { CRON_SECRET: secret, ENABLE_ALCHEMY_OBSERVATION_RECOVERY: 'true' },
        noRecovery,
      )
    ).status,
    503,
  );
});
test('authorized scheduled entrypoint invokes bounded evidence recovery with explicit configuration', async () => {
  const env = {
    CRON_SECRET: secret,
    ENABLE_ALCHEMY_OBSERVATION_RECOVERY: 'true',
    NODE_ENV: 'production',
    VERCEL_ENV: 'production',
    ENABLE_MAINNET: 'true',
    ALCHEMY_ENVIRONMENT: 'production',
    ALCHEMY_API_KEY: 'fixture',
    ALCHEMY_RPC_URL: 'https://base-mainnet.g.alchemy.com/v2/fixture',
    ALCHEMY_WEBHOOK_ID: 'wh_fixture',
    ALCHEMY_WEBHOOK_SIGNING_KEY: 'fixture',
    SUPABASE_URL: 'https://db.example',
    SUPABASE_SERVICE_ROLE_KEY: 'fixture',
  };
  const r = await executeAlchemyRecovery('GET', auth, env, async (c) => {
    assert.equal(c.webhookId, 'wh_fixture');
    return { processed: 1, deferred: 0, failed: 0 };
  });
  assert.equal(r.status, 200);
  assert.equal(r.body.processed, 1);
  assert.equal(
    (
      await executeAlchemyRecovery('GET', auth, env, async () => {
        throw Error('private details');
      })
    ).body.status,
    'recovery_unavailable',
  );
});
test('scoped due query excludes other providers and rejects a cross-provider response before claim', async () => {
  const scope = { provider: 'alchemy', environment: 'live' };
  const store = new SupabaseFencedWebhookStore(
    'https://db.example',
    'fixture',
    async (url, init) => {
      assert.match(url, /due_scoped_provider_webhooks_v2$/);
      assert.deepEqual(JSON.parse(init.body), {
        p_limit: 1,
        p_provider: 'alchemy',
        p_environment: 'live',
      });
      return Response.json([
        { provider: 'stripe', environment: 'live', provider_event_id: 'evt_fixture' },
      ]);
    },
  );
  await assert.rejects(
    () => recoverWebhooks(store, 1, undefined, scope),
    /Invalid scoped recovery response/,
  );
});
