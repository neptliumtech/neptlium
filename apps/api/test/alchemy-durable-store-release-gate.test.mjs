import test from 'node:test';
import assert from 'node:assert/strict';
import { SupabaseRepository } from '../dist/supabase-repository.js';
import { buildApp } from '../dist/app.js';
import { loadConfig } from '../dist/config.js';
import { createHmac } from 'node:crypto';

const secret = 'fixture-not-a-live-alchemy-key';
const payload = { webhookId: 'wh_fixture', id: 'evt_fixture', createdAt: '2026-12-21T00:00:00Z',
  type: 'ADDRESS_ACTIVITY', event: { network: 'BASE_MAINNET', activity: [] } };
const rawBody = JSON.stringify(payload);
const signature = createHmac('sha256', secret).update(rawBody).digest('hex');
const config = () => loadConfig({
  NODE_ENV: 'production', VERCEL_ENV: 'production',
  SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'fixture',
  SUPABASE_ANON_KEY: 'fixture', ALCHEMY_ENVIRONMENT: 'production',
  ALCHEMY_RPC_URL: 'https://base-mainnet.g.alchemy.com/v2/fixture',
  ALCHEMY_API_KEY: 'fixture', ALCHEMY_WEBHOOK_ID: 'wh_fixture',
  ALCHEMY_WEBHOOK_SIGNING_KEY: secret,
});
test('production Supabase repository cannot acknowledge webhook evidence without a durable inbox implementation', async () => {
  const repository = new SupabaseRepository('https://example.supabase.co', 'fixture', async () => {
    assert.fail('unsupported legacy webhook store must not make a network call');
  });
  await assert.rejects(
    repository.recordWebhook({ provider: 'alchemy', eventId: payload.id, digest: 'fixture', state: 'verified' }, 'req_fixture'),
  );
});
test('production Alchemy intake remains disabled without explicit release flag', async () => {
  const app = await buildApp({
    config: config(),
    repository: { recordWebhook: async () => assert.fail('must not persist when disabled') },
    rateLimiter: { check: async () => true },
  });
  const response = await app.inject({
    method: 'POST', url: '/v1/webhooks/alchemy',
    headers: { 'x-alchemy-signature': signature },
    payload: rawBody,
  });
  assert.equal(response.statusCode, 503);
});
