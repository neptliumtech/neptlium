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
