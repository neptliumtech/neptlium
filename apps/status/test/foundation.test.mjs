import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  loadPublicStatus,
  normalizePublicStatus,
  resolvePublicStatusEndpoint,
} from '../app/public-status.mjs';

const root = resolve(import.meta.dirname, '..');
const page = readFileSync(resolve(root, 'app/page.tsx'), 'utf8');

test('status page does not fabricate uptime or an operational state', () => {
  assert.match(page, /Status data unavailable/);
  assert.match(page, /missing or stale signals remain Unknown/);
  assert.match(page, /does not establish\s+service\s+availability/);
  assert.doesNotMatch(page, /99\.9|99\.99|99\.999|All systems operational/i);
});

test('status page exposes only public service categories', () => {
  for (const service of ['Neptlium Website','Neptlium Capital','Neptlium Treasury','Neptlium API','Neptlium Pay','Provider Ingress','Notifications','Documents']) assert.match(page, new RegExp(service));
  assert.doesNotMatch(page, /postgres|supabase|vercel function|circle api key|alchemy key/i);
});


test('public status client accepts only the public allowlist and keeps missing services Unknown', () => {
  const snapshot = normalizePublicStatus({
    generated_at: '2026-12-28T16:00:00.000Z',
    overall: 'operational',
    services: [
      {
        id: 'website',
        name: 'Attacker supplied label is ignored',
        status: 'operational',
        checked_at: '2026-12-28T15:59:00.000Z',
        host: 'private.internal.example',
        database: 'ready',
      },
      {
        id: 'capital',
        status: 'operational',
        checked_at: null,
      },
      {
        id: 'treasury',
        status: 'unexpected',
        checked_at: '2026-12-28T15:59:00.000Z',
      },
      {
        id: 'pay',
        status: 'operational',
        checked_at: '2026-12-28T14:00:00.000Z',
      },
    ],
  });

  assert.equal(snapshot.overall, 'unknown');
  assert.equal(snapshot.services.length, 8);
  assert.equal(snapshot.services[0].name, 'Neptlium Website');
  assert.equal(snapshot.services[0].status, 'operational');
  assert.equal(snapshot.services[1].status, 'unknown');
  assert.equal(snapshot.services[2].status, 'unknown');
  assert.equal(snapshot.services[4].status, 'unknown', 'old timestamps cannot remain operational');
  assert.equal(snapshot.services[3].status, 'unknown');
  assert.deepEqual(Object.keys(snapshot.services[0]).sort(), ['checked_at', 'id', 'name', 'status']);
});

test('public status client rejects malformed timestamps and duplicate service identities', () => {
  assert.equal(normalizePublicStatus({ generated_at: 'not-a-date', services: [] }), null);
  assert.equal(normalizePublicStatus({
    generated_at: '2026-12-28T16:00:00.000Z',
    services: [
      { id: 'website', status: 'operational', checked_at: '2026-12-28T16:00:00.000Z' },
      { id: 'website', status: 'degraded', checked_at: '2026-12-28T16:00:00.000Z' },
    ],
  }), null);
});

test('public status loader makes a bounded, uncached, read-only server request', async () => {
  let url;
  let options;
  const snapshot = await loadPublicStatus(async (requestUrl, requestOptions) => {
    url = requestUrl;
    options = requestOptions;
    return {
      ok: true,
      json: async () => ({
        generated_at: '2026-12-28T16:00:00.000Z',
        services: [
          { id: 'api', status: 'operational', checked_at: '2026-12-28T16:00:00.000Z' },
        ],
      }),
    };
  }, 'https://api.neptlium.com/v1/public/status');

  assert.equal(url, 'https://api.neptlium.com/v1/public/status');
  assert.equal(options.method, 'GET');
  assert.equal(options.cache, 'no-store');
  assert.equal(options.headers.accept, 'application/json');
  assert.ok(options.signal instanceof AbortSignal);
  assert.equal(snapshot.overall, 'unknown', 'unsupported services prevent a false all-operational summary');

  assert.equal(await loadPublicStatus(async () => ({ ok: false }), 'https://failure-api.neptlium.com/v1/public/status'), null);
  assert.equal(await loadPublicStatus(async () => ({ ok: true, json: async () => ({}) }), null), null);
  assert.equal(resolvePublicStatusEndpoint({ VERCEL_ENV: 'production' }), 'https://api.neptlium.com/v1/public/status');
  assert.equal(resolvePublicStatusEndpoint({ VERCEL_ENV: 'preview', NODE_ENV: 'production' }), null);
  assert.equal(resolvePublicStatusEndpoint({
    VERCEL_ENV: 'preview',
    NEPTLIUM_PUBLIC_STATUS_API_URL: 'https://preview-api.example/v1/public/status',
  }), 'https://preview-api.example/v1/public/status');
  assert.equal(resolvePublicStatusEndpoint({
    VERCEL_ENV: 'preview',
    NODE_ENV: 'production',
    NEPTLIUM_PUBLIC_STATUS_API_URL: 'http://preview-api.example/v1/public/status',
  }), null);
  assert.equal(resolvePublicStatusEndpoint({
    VERCEL_ENV: 'preview',
    NEPTLIUM_PUBLIC_STATUS_API_URL: 'https://user:pass@preview-api.example/v1/public/status',
  }), null);
  assert.equal(resolvePublicStatusEndpoint({
    VERCEL_ENV: 'preview',
    NEPTLIUM_PUBLIC_STATUS_API_URL: 'https://preview-api.example/v1/health',
  }), null);
  assert.equal(resolvePublicStatusEndpoint({
    NODE_ENV: 'development',
    NEPTLIUM_PUBLIC_STATUS_API_URL: 'http://localhost:4000/v1/public/status',
  }), 'http://localhost:4000/v1/public/status');
  assert.equal(await loadPublicStatus(async () => { throw new Error('private network detail'); }, 'https://network-api.neptlium.com/v1/public/status'), null);
});

test('status experience uses NXS tokens and does not consume raw internal health endpoints', () => {
  const styles = readFileSync(resolve(root, 'app/global.css'), 'utf8');
  const loader = readFileSync(resolve(root, 'app/public-status.mjs'), 'utf8');
  const layout = readFileSync(resolve(root, 'app/layout.tsx'), 'utf8');
  const postcss = readFileSync(resolve(root, 'postcss.config.mjs'), 'utf8');
  const packageJson = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  assert.match(styles, /@neptlium\/ui\/styles\/tokens\.css/);
  assert.doesNotMatch(styles, /#[0-9a-f]{3,8}\b/i);
  assert.match(page, /loadPublicStatus/);
  assert.match(layout, /ThemeProvider/);
  assert.match(postcss, /@tailwindcss\\/postcss/);
  assert.ok(packageJson.devDependencies['@tailwindcss/postcss']);
  assert.match(page, /stateLabel\\(state, service\\.id\\)/);
  assert.doesNotMatch(page, /aria-live=/);
  assert.match(page, /<time dateTime=/);
  assert.match(layout, /themeBootScript/);
  assert.doesNotMatch(loader, /\/v1\/(health|status)(['"`])/);
  assert.match(loader, /\/v1\/public\/status/);
});


test('public status loader coalesces concurrent requests and caches a snapshot briefly', async () => {
  let calls = 0;
  const endpoint = 'https://cache-api.neptlium.test/v1/public/status';
  const request = async () => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 5));
    return {
      ok: true,
      json: async () => ({
        generated_at: '2026-12-28T16:00:00.000Z',
        services: [{ id: 'api', status: 'operational', checked_at: '2026-12-28T16:00:00.000Z' }],
      }),
    };
  };

  const [first, concurrent] = await Promise.all([
    loadPublicStatus(request, endpoint),
    loadPublicStatus(request, endpoint),
  ]);
  const cached = await loadPublicStatus(request, endpoint);
  assert.equal(calls, 1);
  assert.deepEqual(concurrent, first);
  assert.deepEqual(cached, first);
});
