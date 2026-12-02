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
