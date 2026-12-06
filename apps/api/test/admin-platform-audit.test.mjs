import assert from 'node:assert/strict';
import test from 'node:test';
import { SupabaseAdminRepository } from '../dist/admin-repository.js';

test('admin audit writes to the canonical append-only platform audit table', async () => {
  const calls = [];
  const repository = new SupabaseAdminRepository(
    'https://example.supabase.co',
    'service-role-test-key',
    async (url, init) => {
      calls.push({ url, init });
      return new Response(null, { status: 201 });
    },
  );

  await repository.audit(
    'principal-1',
    'admin.task.create',
    'neptlium_one_task',
    null,
    'request-1',
    { source: 'admin-console' },
  );

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://example.supabase.co/rest/v1/platform_audit_events');
  const payload = JSON.parse(calls[0].init.body);
  assert.deepEqual(payload, {
    actor_user_id: 'principal-1',
    event_type: 'admin.task.create',
    resource_type: 'neptlium_one_task',
    resource_id: 'collection',
    request_id: 'request-1',
    metadata: { source: 'admin-console' },
  });
  assert.equal(calls[0].init.method, 'POST');
});

test('admin audit fails closed when canonical append-only audit storage is unavailable', async () => {
  const repository = new SupabaseAdminRepository(
    'https://example.supabase.co',
    'service-role-test-key',
    async () => new Response(null, { status: 503 }),
  );

  await assert.rejects(
    () => repository.audit('principal-1', 'admin.read', 'admin_session', 'principal-1', 'request-2'),
    (error) => error.code === 'audit_unavailable' && error.status === 503,
  );
});

test('account repository audit writes to the canonical append-only platform audit table', async () => {
  const { SupabaseRepository } = await import('../dist/supabase-repository.js');
  const calls = [];
  const repository = new SupabaseRepository('https://example.supabase.co', 'service-role-test-key', async (url, init) => {
    calls.push({ url, init });
    return new Response(null, { status: 201 });
  });

  await repository.audit({
    actorId: 'principal-1',
    operation: 'capital.provider_wallet.create',
    resourceId: 'wallet-1',
    newState: 'created',
    requestId: 'request-3',
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://example.supabase.co/rest/v1/platform_audit_events');
  assert.deepEqual(JSON.parse(calls[0].init.body), {
    actor_user_id: 'principal-1',
    event_type: 'capital.provider_wallet.create',
    resource_type: 'capital_provider_wallet',
    resource_id: 'wallet-1',
    request_id: 'request-3',
    metadata: { old_state: null, new_state: 'created' },
  });
});

test('no API source writes to the retired api_audit_events relation', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const dir = new URL('../src/', import.meta.url);
  for (const name of readdirSync(dir).filter((file) => file.endsWith('.ts'))) {
    assert.doesNotMatch(readFileSync(new URL(name, dir), 'utf8'), /api_audit_events/, name);
  }
});

test('admin audit listing queries canonical append-only events with bounded paging', async () => {
  const calls = [];
  const repository = new SupabaseAdminRepository(
    'https://example.supabase.co',
    'service-role-test-key',
    async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify([{ id: 'event-1', event_type: 'admin.read' }]), {
        status: 200,
        headers: { 'content-range': '0-0/1' },
      });
    },
  );

  const result = await repository.listPlatformAuditEvents(
    new URLSearchParams('page=0&event_type=admin.read&resource_type=admin_session'),
  );

  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /platform_audit_events/);
  assert.match(calls[0].url, /event_type=eq.admin.read/);
  assert.match(calls[0].url, /resource_type=eq.admin_session/);
  assert.deepEqual(result, {
    rows: [{ id: 'event-1', event_type: 'admin.read' }],
    total: 1,
  });
});

test('audit pagination keeps filters, cutoff and deterministic order on subsequent pages', async () => {
  const calls = [];
  const repository = new SupabaseAdminRepository(
    'https://example.supabase.co',
    'service-role-test-key',
    async (url, init) => {
      calls.push({ query: new URL(url).searchParams, range: init.headers.range });
      return new Response(null, { status: 416, headers: { 'content-range': '*/51' } });
    },
  );
  const asOf = '2026-12-06T12:00:00.000Z';
  const result = await repository.listPlatformAuditEvents(new URLSearchParams({
    page: '2', event_type: 'admin.read', resource_type: 'admin_session', as_of: asOf,
  }));

  assert.equal(calls[0].range, '100-149');
  assert.equal(calls[0].query.get('order'), 'created_at.desc,id.desc');
  assert.equal(calls[0].query.get('created_at'), `lte.${asOf}`);
  assert.equal(calls[0].query.get('event_type'), 'eq.admin.read');
  assert.equal(calls[0].query.get('resource_type'), 'eq.admin_session');
  assert.deepEqual(result, { rows: [], total: 51 });
  await assert.rejects(repository.listPlatformAuditEvents(new URLSearchParams({ page: '-1' })),
    { code: 'validation_failed' });
  await assert.rejects(repository.listPlatformAuditEvents(new URLSearchParams({ as_of: 'invalid' })),
    { code: 'validation_failed' });
  assert.equal(calls.length, 1);
});
