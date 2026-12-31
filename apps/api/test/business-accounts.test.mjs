import assert from 'node:assert/strict';
import test from 'node:test';
import { buildApp } from '../dist/app.js';
import { loadConfig } from '../dist/config.js';
import { SupabasePlatformCoreRepository } from '../dist/platform-core-repository.js';

const ownerA = '10000000-0000-4000-8000-000000000001';
const ownerB = '10000000-0000-4000-8000-000000000002';
const businessA = '20000000-0000-4000-8000-000000000001';
const businessB = '20000000-0000-4000-8000-000000000002';
const inactiveBusiness = '20000000-0000-4000-8000-000000000003';
const rows = [
  {
    user: ownerA,
    membership: 'active',
    owner: 'active',
    role: 'operator',
    organization: { id: businessA, name: 'Alpha' },
  },
  {
    user: ownerB,
    membership: 'active',
    owner: 'active',
    role: 'owner',
    organization: { id: businessB, name: 'Beta' },
  },
  {
    user: ownerA,
    membership: 'revoked',
    owner: 'active',
    role: 'owner',
    organization: { id: businessB, name: 'Beta' },
  },
  {
    user: ownerA,
    membership: 'active',
    owner: 'suspended',
    role: 'owner',
    organization: { id: inactiveBusiness, name: 'Inactive' },
  },
];

test('business reads are bound to Supabase subject and active membership and owner status', async () => {
  const repository = new SupabasePlatformCoreRepository(
    'https://fixture.invalid',
    'fixture-key',
    async (target) => {
      const url = new URL(target);
      assert.equal(url.pathname, '/rest/v1/organization_memberships');
      const query = url.searchParams;
      assert.equal(
        query.get('select'),
        'role,organization:organizations!inner(id,name,platform_owners!inner(id))',
      );
      assert.equal(query.get('organization.platform_owners.owner_type'), 'eq.organization');
      const id = query.get('organization_id');
      return Response.json(
        rows.filter(
          (entry) =>
            query.get('user_id') === `eq.${entry.user}` &&
            query.get('status') === `eq.${entry.membership}` &&
            query.get('organization.platform_owners.status') === `eq.${entry.owner}` &&
            (!id || id === `eq.${entry.organization.id}`),
        ),
      );
    },
  );
  const app = await buildApp({
    config: loadConfig({ NODE_ENV: 'test' }),
    authenticate: async (token) => ({
      id: 'different-internal-principal',
      ...(token === 'no-subject' ? {} : { providerSubject: token === 'a' ? ownerA : ownerB }),
    }),
    businessAccounts: repository,
  });
  const get = (query = '', token = 'a') =>
    app.inject({
      method: 'GET',
      url: `/v1/account/businesses${query}`,
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
  assert.equal((await get('', '')).statusCode, 401);
  assert.equal((await get('', 'no-subject')).statusCode, 503);
  assert.deepEqual((await get()).json(), {
    accounts: [{ id: businessA, name: 'Alpha', role: 'operator' }],
  });
  assert.deepEqual((await get('', 'b')).json(), {
    accounts: [{ id: businessB, name: 'Beta', role: 'owner' }],
  });
  assert.deepEqual((await get(`?organization=${businessA}`)).json(), {
    account: { id: businessA, name: 'Alpha', role: 'operator' },
  });
  assert.equal((await get(`?organization=${businessA}`, 'b')).statusCode, 404);
  assert.equal((await get(`?organization=${businessB}`)).statusCode, 404);
  assert.equal((await get(`?organization=${inactiveBusiness}`)).statusCode, 404);
  assert.equal((await get('?organization=invalid')).statusCode, 422);
  assert.equal((await get(`?organization=${businessA}&organization=${businessB}`)).statusCode, 422);
});
