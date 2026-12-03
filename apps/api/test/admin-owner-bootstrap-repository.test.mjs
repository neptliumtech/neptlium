import assert from 'node:assert/strict';
import test from 'node:test';
import { SupabaseAdminRepository } from '../dist/admin-repository.js';

test('owner identity lookup validates the active bearer session through Supabase Auth', async () => {
  const calls = [];
  const repository = new SupabaseAdminRepository(
    'https://example.supabase.co',
    'service-role-test-key',
    async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({
        id: 'owner-user-id',
        email: 'neptlium@gmail.com',
        email_confirmed_at: '2026-12-02T12:00:00Z',
      }), { status: 200 });
    },
  );

  const user = await repository.getAuthenticatedUser('verified-user-access-token');
  assert.deepEqual(user, {
    id: 'owner-user-id',
    email: 'neptlium@gmail.com',
    emailConfirmedAt: '2026-12-02T12:00:00Z',
  });
  assert.equal(calls[0].url, 'https://example.supabase.co/auth/v1/user');
  assert.equal(calls[0].init.headers.authorization, 'Bearer verified-user-access-token');
});

test('owner provisioning is limited to one existing super-admin slot', async () => {
  const calls = [];
  const repository = new SupabaseAdminRepository(
    'https://example.supabase.co',
    'service-role-test-key',
    async (url, init) => {
      calls.push({ url, init });
      if (url.includes('user_roles?role=eq.super_admin')) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      return new Response(null, { status: init.method === 'DELETE' ? 204 : 201 });
    },
  );

  assert.equal(await repository.countSuperAdmins(), 0);
  await repository.provisionPrimaryOwner('owner-user-id');
  await repository.revokePrimaryOwner('owner-user-id');

  const insert = calls.find((call) => call.init.method === 'POST');
  const remove = calls.find((call) => call.init.method === 'DELETE');
  assert.equal(insert.url, 'https://example.supabase.co/rest/v1/user_roles');
  assert.deepEqual(JSON.parse(insert.init.body), {
    user_id: 'owner-user-id',
    role: 'super_admin',
  });
  assert.match(remove.url, /user_id=eq.owner-user-id&role=eq.super_admin/);
});
