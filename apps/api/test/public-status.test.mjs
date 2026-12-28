import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { buildApp } from '../dist/app.js';
import { loadConfig } from '../dist/config.js';
import { getSharedProductHealthReader } from '../dist/product-health.js';

const config = loadConfig({ NODE_ENV: 'test' });
const generatedAt = new Date().toISOString();

function byIdTimestamp(services, id) {
  return services.find((service) => service.id === id)?.checked_at;
}

function productHealthSnapshot() {
  return {
    ttl_seconds: 60,
    configured_targets: 4,
    invalid_entries: 0,
    products: [
      {
        id: 'web', name: 'Public Web', source: 'http_probe', state: 'reachable',
        reason: null, host: 'private-web.internal.example', http_status: 200,
        latency_ms: 24, checked_at: generatedAt, freshness: 'fresh', readiness: null,
      },
      {
        id: 'capital', name: 'Capital', source: 'http_probe', state: 'reachable',
        reason: null, host: 'private-capital.internal.example', http_status: 200,
        latency_ms: 31, checked_at: '2026-12-28T14:00:00.000Z', freshness: 'stale', readiness: null,
      },
      {
        id: 'treasury', name: 'Treasury', source: 'http_probe', state: 'http_error',
        reason: 'http_503', host: 'private-treasury.internal.example', http_status: 503,
        latency_ms: 45, checked_at: generatedAt, freshness: 'fresh', readiness: null,
      },
      {
        id: 'pay', name: 'Pay', source: 'http_probe', state: 'reachable',
        reason: null, host: 'private-pay.internal.example', http_status: 200,
        latency_ms: 18, checked_at: generatedAt, freshness: 'fresh', readiness: null,
      },
      {
        id: 'docs', name: 'Docs', source: 'http_probe', state: 'not_configured',
        reason: 'target_not_configured', host: null, http_status: null,
        latency_ms: null, checked_at: null, freshness: 'unavailable', readiness: null,
      },
      {
        id: 'api', name: 'Platform API', source: 'api_readiness', state: 'degraded',
        reason: 'governed_financial_storage_not_ready', host: null, http_status: null,
        latency_ms: 12, checked_at: generatedAt, freshness: 'fresh',
        readiness: { database: 'ready', governed_financial_storage: 'not_ready' },
      },
      {
        id: 'admin', name: 'Admin', source: 'http_probe', state: 'reachable',
        reason: null, host: 'private-admin.internal.example', http_status: 200,
        latency_ms: 12, checked_at: generatedAt, freshness: 'fresh', readiness: null,
      },
    ],
  };
}

test('public status is unauthenticated, read-only and exposes only the eight approved service categories', async () => {
  let reads = 0;
  const rateLimitCalls = [];
  const app = await buildApp({
    config,
    rateLimiter: { consume: async (...args) => { rateLimitCalls.push(args); } },
    productHealth: { read: async () => { reads += 1; return productHealthSnapshot(); } },
  });
  const response = await app.inject({
    method: 'GET',
    url: '/v1/public/status',
    clientAddress: 'status-server',
  });
  const body = response.json();

  assert.equal(response.statusCode, 200);
  assert.equal(reads, 1);
  assert.deepEqual(rateLimitCalls, [['status-server:public_status', 300, 60_000]]);
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.equal(response.headers['x-content-type-options'], 'nosniff');
  assert.ok(Number.isFinite(Date.parse(body.generated_at)));
  assert.equal(byIdTimestamp(body.services, 'api'), body.generated_at);
  assert.equal(body.overall, 'degraded');
  assert.deepEqual(body.services.map(({ id }) => id), [
    'website', 'capital', 'treasury', 'api', 'pay',
    'provider_ingress', 'notifications', 'documents',
  ]);

  const byId = Object.fromEntries(body.services.map((service) => [service.id, service]));
  assert.equal(byId.website.status, 'operational');
  assert.equal(byId.capital.status, 'unknown', 'stale signals must not be shown as operational');
  assert.equal(byId.treasury.status, 'degraded');
  assert.equal(byId.api.status, 'operational', 'public API reachability is not financial readiness');
  assert.equal(byId.pay.status, 'operational');
  assert.equal(byId.provider_ingress.status, 'unknown');
  assert.equal(byId.notifications.status, 'unknown');
  assert.equal(byId.documents.status, 'unknown');

  for (const service of body.services) {
    assert.deepEqual(Object.keys(service).sort(), ['checked_at', 'id', 'name', 'status']);
  }
  const serialized = JSON.stringify(body);
  for (const privateValue of [
    'private-web.internal.example',
    'private-capital.internal.example',
    'private-treasury.internal.example',
    'private-pay.internal.example',
    'private-admin.internal.example',
    'governed_financial_storage',
    'database',
    'http_status',
    'latency_ms',
    'http_503',
    'target_not_configured',
  ]) assert.equal(serialized.includes(privateValue), false);
});

test('public status fails closed when observations are absent or stale', async () => {
  const app = await buildApp({
    config,
    productHealth: {
      read: async () => ({
        ttl_seconds: 60,
        configured_targets: 0,
        invalid_entries: 0,
        products: [],
      }),
    },
  });
  const response = await app.inject({ method: 'GET', url: '/v1/public/status' });
  const body = response.json();
  assert.equal(response.statusCode, 200);
  assert.equal(body.overall, 'unknown');
  assert.ok(body.services.filter((service) => service.id !== 'api').every((service) => {
    return service.status === 'unknown' && service.checked_at === null;
  }));
});

test('public status treats malformed and duplicate probe observations as Unknown', async () => {
  for (const products of [
    null,
    [
      {
        id: 'web', state: 'reachable', freshness: 'fresh',
        checked_at: '2026-12-28T14:00:00.000Z', host: 'old-but-marked-fresh.internal.example',
      },
    ],
    [
      {
        id: 'web', state: 'reachable', freshness: 'fresh',
        checked_at: generatedAt, host: 'private-a.internal.example',
      },
      {
        id: 'web', state: 'http_error', freshness: 'fresh',
        checked_at: generatedAt, host: 'private-b.internal.example',
      },
      null,
      { state: 'reachable', freshness: 'fresh', checked_at: generatedAt },
    ],
  ]) {
    const app = await buildApp({
      config,
      productHealth: {
        read: async () => ({ ttl_seconds: 60, configured_targets: 1, invalid_entries: 0, products }),
      },
    });
    const response = await app.inject({ method: 'GET', url: '/v1/public/status' });
    const body = response.json();
    assert.equal(response.statusCode, 200);
    assert.equal(body.services.find((service) => service.id === 'website').status, 'unknown');
    assert.equal(body.services.find((service) => service.id === 'website').checked_at, null);
    assert.equal(JSON.stringify(body).includes('private-a.internal.example'), false);
    assert.equal(JSON.stringify(body).includes('private-b.internal.example'), false);
  }
});

test('public status does not change the existing internal health and funding status contracts', async () => {
  const app = await buildApp({ config });
  const health = await app.inject({ method: 'GET', url: '/v1/health' });
  const status = await app.inject({ method: 'GET', url: '/v1/status' });
  assert.equal(health.statusCode, 200);
  assert.equal(typeof health.json().database, 'string');
  assert.equal(typeof health.json().governed_financial_storage, 'string');
  assert.equal(typeof status.json().capabilities, 'object');
});


test('public Status and Admin overview share one in-process product-health reader', () => {
  const appSource = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8');
  const adminSource = readFileSync(new URL('../src/admin-http.ts', import.meta.url), 'utf8');
  assert.match(appSource, /getSharedProductHealthReader/);
  assert.match(adminSource, /getSharedProductHealthReader/);

  let factories = 0;
  const reader = { read: async () => productHealthSnapshot() };
  const first = getSharedProductHealthReader('public-status-shared-reader-test', () => {
    factories += 1;
    return reader;
  });
  const second = getSharedProductHealthReader('public-status-shared-reader-test', () => {
    factories += 1;
    return { read: async () => productHealthSnapshot() };
  });
  assert.strictEqual(first, second);
  assert.equal(factories, 1);
});
