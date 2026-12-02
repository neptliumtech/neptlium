import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { loadConfig } from '../dist/config.js';
import { executeAdminHttp } from '../dist/admin-http.js';
import { buildAdminOverview } from '../dist/admin-overview.js';
import { SupabaseAdminRepository } from '../dist/admin-repository.js';
import {
  createProductHealthMonitor,
  parseProductHealthTargets,
  PROBED_PRODUCTS,
} from '../dist/product-health.js';

const config = loadConfig({ NODE_ENV: 'test', API_ALLOWED_ORIGINS: 'http://localhost:3002' });
const base = { headers: { authorization: 'Bearer valid-token' }, clientAddress: '127.0.0.1' };
const authenticate = async (token) => (token === 'valid-token' ? { id: 'user-1', assuranceLevel: 'aal2' } : null);
const readyApi = async () => ({ database: 'ready', governed_financial_storage: 'ready' });

function overviewRepository(overrides = {}) {
  const auditEntries = [];
  return {
    auditEntries,
    getRole: async () => 'super_admin',
    listCanonicalWithdrawals: async (_query, pending) => {
      assert.equal(pending, true);
      return { rows: [{ id: 'transfer-1' }, { id: 'transfer-2' }], total: 2 };
    },
    listAllocations: async (query, pending) => {
      assert.equal(pending, false);
      assert.equal(query.get('status'), 'pending_review');
      return { rows: [{ id: 'allocation-1' }], total: 1 };
    },
    listRecentPlatformAuditEvents: async (limit) => {
      assert.equal(limit, 10);
      return [
        {
          id: 'event-1',
          actor_user_id: 'user-1',
          event_type: 'platform.owner.bootstrap',
          resource_type: 'platform_owner',
          resource_id: 'owner-1',
          created_at: '2026-12-01T10:00:00.000Z',
          metadata: { secret: 'must-not-leak' },
        },
      ];
    },
    audit: async (...args) => {
      auditEntries.push(args);
    },
    ...overrides,
  };
}

const staticProductHealth = {
  read: async () => ({
    ttl_seconds: 60,
    configured_targets: 0,
    invalid_entries: 0,
    products: [],
  }),
};

async function getOverview(repository, productHealth = staticProductHealth) {
  return executeAdminHttp(
    config,
    { ...base, method: 'GET', url: '/v1/admin/overview' },
    { repository, authenticate, productHealth },
  );
}

test('product health targets are not_configured when the env var is unset and nothing is probed', async () => {
  assert.deepEqual(loadConfig({ NODE_ENV: 'test' }).PRODUCT_HEALTH_TARGETS, { targets: {}, invalid: [] });
  let fetches = 0;
  const monitor = createProductHealthMonitor({
    targets: parseProductHealthTargets(undefined),
    readiness: readyApi,
    fetch: async () => {
      fetches += 1;
      return new Response(null, { status: 200 });
    },
  });
  const snapshot = await monitor.read();
  assert.equal(fetches, 0);
  assert.equal(snapshot.configured_targets, 0);
  const probed = snapshot.products.filter((product) => product.source === 'http_probe');
  assert.equal(probed.length, PROBED_PRODUCTS.length);
  for (const product of probed) {
    assert.equal(product.state, 'not_configured');
    assert.equal(product.reason, 'target_not_configured');
    assert.equal(product.host, null);
    assert.equal(product.checked_at, null);
    assert.equal(product.freshness, 'unavailable');
  }
  const api = snapshot.products.find((product) => product.id === 'api');
  assert.equal(api.source, 'api_readiness');
  assert.equal(api.state, 'ready');
  assert.equal(api.freshness, 'fresh');
});

test('product health target parsing accepts JSON or name=url lists and rejects unsafe entries', () => {
  assert.deepEqual(
    parseProductHealthTargets('web=https://web.example/,docs=https://docs.example/health').targets,
    { web: 'https://web.example/', docs: 'https://docs.example/health' },
  );
  assert.deepEqual(
    parseProductHealthTargets('{"status":"https://status.example/"}').targets,
    { status: 'https://status.example/' },
  );
  const rejected = parseProductHealthTargets(
    'web=http://web.example/,pay=https://user:pass@pay.example/,api=https://api.example/,docs=https://a.example/,docs=https://b.example/,mystery=https://x.example/,garbage',
  );
  assert.deepEqual(rejected.targets, {});
  assert.deepEqual(
    [...rejected.invalid].sort(),
    ['api', 'docs', 'malformed', 'pay', 'unknown_product', 'web'],
  );
  assert.deepEqual(parseProductHealthTargets('{not json').invalid, ['malformed']);
  // Invalid optional targets never fail API configuration.
  assert.doesNotThrow(() => loadConfig({ NODE_ENV: 'test', NEPTLIUM_PRODUCT_HEALTH_TARGETS: 'garbage' }));
});

test('product health reuses cached probe results within the TTL and refreshes after it', async () => {
  let clock = Date.parse('2026-12-02T12:00:00.000Z');
  const calls = [];
  let readinessCalls = 0;
  const monitor = createProductHealthMonitor({
    targets: parseProductHealthTargets('web=https://web.example/,docs=https://docs.example/'),
    readiness: async () => {
      readinessCalls += 1;
      return { database: 'ready', governed_financial_storage: 'not_ready' };
    },
    now: () => clock,
    ttlMs: 60_000,
    fetch: async (url, init) => {
      calls.push({ url, init });
      return new Response(null, { status: url.includes('docs') ? 503 : 200 });
    },
  });

  const first = await monitor.read();
  assert.equal(calls.length, 2);
  assert.equal(readinessCalls, 1);
  for (const call of calls) {
    assert.equal(call.init.method, 'GET');
    assert.equal(call.init.redirect, 'manual');
    assert.ok(call.init.signal instanceof AbortSignal);
  }
  const web = first.products.find((product) => product.id === 'web');
  assert.equal(web.state, 'reachable');
  assert.equal(web.host, 'web.example');
  assert.equal(web.http_status, 200);
  assert.equal(web.checked_at, '2026-12-02T12:00:00.000Z');
  assert.equal(web.freshness, 'fresh');
  const docs = first.products.find((product) => product.id === 'docs');
  assert.equal(docs.state, 'http_error');
  assert.equal(docs.reason, 'http_503');
  const api = first.products.find((product) => product.id === 'api');
  assert.equal(api.state, 'degraded');
  assert.equal(api.reason, 'governed_financial_storage_not_ready');

  clock += 30_000;
  const cached = await monitor.read();
  assert.equal(calls.length, 2, 'no new probes inside the TTL');
  assert.equal(readinessCalls, 1);
  assert.equal(cached.products.find((product) => product.id === 'web').checked_at, web.checked_at);
  assert.equal(cached.products.find((product) => product.id === 'web').freshness, 'fresh');

  clock += 31_000;
  await monitor.read();
  assert.equal(calls.length, 4, 'probes rerun once the TTL elapses');
  assert.equal(readinessCalls, 2);
});

test('concurrent reads share one in-flight refresh', async () => {
  let fetches = 0;
  const monitor = createProductHealthMonitor({
    targets: parseProductHealthTargets('web=https://web.example/'),
    readiness: readyApi,
    fetch: async () => {
      fetches += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return new Response(null, { status: 204 });
    },
  });
  await Promise.all([monitor.read(), monitor.read(), monitor.read()]);
  assert.equal(fetches, 1);
});

test('probe timeout yields unavailable instead of throwing, and errors never leak', async () => {
  const monitor = createProductHealthMonitor({
    targets: parseProductHealthTargets('web=https://web.example/,pay=https://pay.example/'),
    readiness: () => new Promise(() => {}),
    probeTimeoutMs: 20,
    readinessTimeoutMs: 20,
    fetch: (url, init) => {
      if (url.includes('pay')) return Promise.reject(new Error('private network diagnostic'));
      // Hangs until aborted, like a stalled upstream.
      return new Promise((_resolve, reject) => {
        init.signal.addEventListener('abort', () => reject(init.signal.reason));
      });
    },
  });
  const snapshot = await monitor.read();
  const web = snapshot.products.find((product) => product.id === 'web');
  assert.equal(web.state, 'unavailable');
  assert.equal(web.reason, 'timeout');
  assert.equal(web.http_status, null);
  assert.equal(web.freshness, 'unavailable');
  assert.equal(typeof web.checked_at, 'string');
  const pay = snapshot.products.find((product) => product.id === 'pay');
  assert.equal(pay.state, 'unavailable');
  assert.equal(pay.reason, 'network_error');
  const api = snapshot.products.find((product) => product.id === 'api');
  assert.equal(api.state, 'unavailable');
  assert.equal(api.reason, 'timeout');
  assert.equal(JSON.stringify(snapshot).includes('private network diagnostic'), false);
});

test('GET /v1/admin/overview returns every panel from real sources and writes no audit rows', async () => {
  const repository = overviewRepository();
  const response = await getOverview(repository);
  assert.equal(response.statusCode, 200);
  const body = JSON.parse(response.body);
  assert.equal(typeof body.generated_at, 'string');
  assert.equal(body.panels.product_health.state, 'available');
  assert.equal(body.panels.approvals.state, 'available');
  assert.deepEqual(
    body.panels.approvals.data.queues.map(({ id, state, count }) => [id, state, count]),
    [
      ['canonical_withdrawals', 'available', 2],
      ['allocation_requests', 'available', 1],
    ],
  );
  assert.deepEqual(body.panels.engineering.state, 'not_configured');
  assert.deepEqual(body.panels.engineering.reason, 'github_app_not_connected');
  assert.deepEqual(body.panels.deployments.state, 'not_configured');
  assert.deepEqual(body.panels.deployments.reason, 'vercel_access_unavailable');
  assert.equal(body.panels.recent_events.state, 'available');
  assert.deepEqual(body.panels.recent_events.data.events, [
    {
      id: 'event-1',
      actor_user_id: 'user-1',
      event_type: 'platform.owner.bootstrap',
      resource_type: 'platform_owner',
      resource_id: 'owner-1',
      created_at: '2026-12-01T10:00:00.000Z',
    },
  ]);
  assert.equal(response.body.includes('must-not-leak'), false);
  assert.equal(repository.auditEntries.length, 0, 'reading the overview must not write audit rows');
});

test('overview returns partial data when individual sources throw', async () => {
  const repository = overviewRepository({
    listCanonicalWithdrawals: async () => {
      throw new Error('connection reset with internal host detail');
    },
    listRecentPlatformAuditEvents: async () => {
      throw new Error('relation does not exist');
    },
  });
  const failingHealth = {
    read: async () => {
      throw new Error('probe exploded');
    },
  };
  const response = await getOverview(repository, failingHealth);
  assert.equal(response.statusCode, 200);
  const body = JSON.parse(response.body);
  assert.equal(body.panels.product_health.state, 'unavailable');
  assert.equal(body.panels.product_health.reason, 'source_unavailable');
  assert.equal(body.panels.approvals.state, 'partial');
  const [withdrawals, allocations] = body.panels.approvals.data.queues;
  assert.equal(withdrawals.state, 'unavailable');
  assert.equal(withdrawals.count, null, 'UNKNOWN != ZERO');
  assert.equal(withdrawals.reason, 'source_unavailable');
  assert.equal(allocations.state, 'available');
  assert.equal(allocations.count, 1);
  assert.equal(body.panels.recent_events.state, 'unavailable');
  assert.equal(body.panels.engineering.state, 'not_configured');
  for (const secret of ['internal host detail', 'relation does not exist', 'probe exploded'])
    assert.equal(response.body.includes(secret), false);
  assert.equal(repository.auditEntries.length, 0);
});

test('overview marks approvals unavailable when every queue fails and bounds slow sources', async () => {
  const hang = () => new Promise(() => {});
  const overview = await buildAdminOverview({
    repository: {
      listCanonicalWithdrawals: async () => {
        throw new Error('down');
      },
      listAllocations: async () => ({ rows: [{ id: 'a' }, { id: 'b' }], total: 1 }),
      listRecentPlatformAuditEvents: hang,
    },
    productHealth: { read: hang },
    panelTimeoutMs: 20,
  });
  assert.equal(overview.panels.approvals.state, 'unavailable');
  assert.equal(overview.panels.approvals.reason, 'all_sources_unavailable');
  assert.equal(overview.panels.product_health.state, 'unavailable');
  assert.equal(overview.panels.product_health.reason, 'timeout');
  assert.equal(overview.panels.recent_events.state, 'unavailable');
  assert.equal(overview.panels.recent_events.reason, 'timeout');
});

test('overview remains behind exact super_admin authority', async () => {
  for (const role of ['admin', 'manager', 'operator', 'user', null]) {
    const response = await getOverview(overviewRepository({ getRole: async () => role }));
    assert.equal(response.statusCode, 403);
    assert.equal(JSON.parse(response.body).error.code, 'admin_forbidden');
  }
  const unauthenticated = await executeAdminHttp(
    config,
    { method: 'GET', url: '/v1/admin/overview', headers: {}, clientAddress: '127.0.0.1' },
    { repository: overviewRepository(), authenticate, productHealth: staticProductHealth },
  );
  assert.equal(unauthenticated.statusCode, 401);
});

test('recent platform audit events are read-only, exclude operator reads, column-limited and limit-validated', async () => {
  const calls = [];
  const repository = new SupabaseAdminRepository(
    'https://example.supabase.co',
    'server-secret',
    async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify([]), { status: 200 });
    },
  );
  assert.deepEqual(await repository.listRecentPlatformAuditEvents(10), []);
  assert.equal(calls.length, 1);
  assert.equal(
    calls[0].url,
    'https://example.supabase.co/rest/v1/platform_audit_events?select=id,actor_user_id,event_type,resource_type,resource_id,created_at&event_type=neq.admin.session.read&event_type=not.like.*.list&order=created_at.desc&limit=10',
  );
  assert.equal(calls[0].init.method, undefined, 'GET only; no audit write');
  assert.equal(calls[0].init.body, undefined);
  for (const invalid of [0, 51, 2.5, Number.NaN, '10'])
    await assert.rejects(() => repository.listRecentPlatformAuditEvents(invalid), /Audit event limit/);
  assert.equal(calls.length, 1);
});

test('overview route source performs no audit write and /v1/health reuses shared readiness', () => {
  const routes = readFileSync(new URL('../src/admin-routes.ts', import.meta.url), 'utf8');
  const start = routes.indexOf("path === '/v1/admin/overview'");
  assert.notEqual(start, -1);
  const block = routes.slice(start, routes.indexOf('\n  if (', start + 1));
  assert.match(block, /buildAdminOverview/);
  assert.doesNotMatch(block, /audit\(/);
  const app = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8');
  assert.match(app, /readApiReadiness\(/);
  const http = readFileSync(new URL('../src/admin-http.ts', import.meta.url), 'utf8');
  assert.match(http, /readApiReadiness\(/);
  const health = readFileSync(new URL('../src/product-health.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(health, /https:\/\/[a-z.]*neptlium\.com/);
});
