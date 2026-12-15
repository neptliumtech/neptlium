import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { buildApp } from '../dist/app.js';
import { loadConfig } from '../dist/config.js';
import { SupabaseBusinessSetupRepository } from '../dist/business-setup.js';

const applicantA = '10000000-0000-4000-8000-000000000001';
const applicantB = '10000000-0000-4000-8000-000000000002';
const storage = new Map();
let requests = 0;
const repository = new SupabaseBusinessSetupRepository(
  'https://fixture.invalid',
  'fixture-key',
  async (target, init) => {
    requests++;
    const url = new URL(target);
    assert.equal(url.pathname, '/rest/v1/business_setup_drafts');
    assert.equal(url.searchParams.get('select'), 'revision,data');
    const applicant = url.searchParams.get('applicant_id')?.slice(3);
    if (init.method === 'POST') {
      const { applicant_id, revision, data } = JSON.parse(init.body);
      assert.equal(
        init.headers.get('prefer'),
        'resolution=ignore-duplicates,return=representation',
      );
      if (storage.has(applicant_id)) return Response.json([]);
      storage.set(applicant_id, { revision, data });
      return Response.json([{ revision, data }]);
    }
    const current = storage.get(applicant);
    if (init.method === 'PATCH') {
      assert.equal(init.headers.get('prefer'), 'return=representation');
      if (!current || url.searchParams.get('revision') !== `eq.${current.revision}`)
        return Response.json([]);
      const { revision, data } = JSON.parse(init.body);
      storage.set(applicant, { revision, data });
      return Response.json([{ revision, data }]);
    }
    return Response.json(current ? [current] : []);
  },
);

test('business drafts save and resume by authenticated subject, protecting newer revisions', async () => {
  const app = await buildApp({
    config: loadConfig({ NODE_ENV: 'test' }),
    authenticate: async (token) => ({
      id: 'internal-principal',
      ...(token !== 'unknown' && { providerSubject: token === 'a' ? applicantA : applicantB }),
    }),
    businessSetup: repository,
  });
  const send = (method, token, payload, path = '') =>
    app.inject({
      method,
      url: '/v1/account/business-setup' + path,
      payload,
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
  assert.equal((await send('GET', null)).statusCode, 401);
  assert.equal((await send('GET', 'unknown')).statusCode, 503);
  assert.deepEqual((await send('GET', 'a')).json(), { revision: 0, data: {} });
  const first = await send('PUT', 'a', {
    applicant_id: applicantB,
    revision: 0,
    data: { legalName: ' Alpha ' },
  });
  assert.deepEqual(first.json(), { revision: 1, data: { legalName: 'Alpha' } });
  assert.deepEqual((await send('GET', 'b')).json(), { revision: 0, data: {} });
  assert.equal((await send('PUT', 'a', { revision: 0, data: {} })).statusCode, 409);
  const update = { revision: 1, data: { legalName: 'Alpha Studio', jurisdiction: 'GB' } };
  const results = await Promise.all([send('PUT', 'a', update), send('PUT', 'a', update)]);
  assert.deepEqual(results.map((result) => result.statusCode).sort(), [200, 409]);
  assert.deepEqual((await send('GET', 'a')).json(), { revision: 2, data: update.data });
  assert.equal(
    (await send('PUT', 'a', { revision: 2, data: { verificationState: 'approved' } })).statusCode,
    422,
  );
  assert.equal(
    (await send('PUT', 'a', { revision: 2, data: { activities: 'a'.repeat(1201) } })).statusCode,
    422,
  );
  const before = requests;
  for (const invalid of ['\u0000', '\uD800', '\uDC00']) {
    assert.equal(
      (await send('PUT', 'a', { revision: 2, data: { legalName: invalid } })).statusCode,
      422,
    );
  }
  assert.equal(requests, before);
  assert.equal((await send('POST', 'a', {}, '/submit')).statusCode, 404);
});

test('malformed successful storage responses fail closed', async () => {
  for (const payload of [{}, [{ revision: 0, data: {} }], [{ revision: 1, data: [] }]]) {
    const malformed = new SupabaseBusinessSetupRepository(
      'https://fixture.invalid',
      'fixture-key',
      async () => Response.json(payload),
    );
    await assert.rejects(malformed.get(applicantA), { status: 503, code: 'data_unavailable' });
    await assert.rejects(malformed.save(applicantA, { revision: 1, data: {} }), {
      status: 503,
      code: 'data_unavailable',
    });
  }
});

test('draft migration grants access to the API service role and denies browser roles', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create schema auth;
      create table auth.users(id uuid primary key);
      insert into auth.users(id) values ('${applicantA}');
      create role authenticated;
      create role anon;
      create role service_role bypassrls;
      alter default privileges in schema public grant all on tables to service_role;
    `);
    await db.exec(
      readFileSync(
        new URL(
          '../../../supabase/migrations/20261215120000_business_setup_drafts.sql',
          import.meta.url,
        ),
        'utf8',
      ),
    );
    await db.exec('set role service_role');
    await db.query(
      'insert into public.business_setup_drafts(applicant_id, revision, data) values ($1, 1, $2)',
      [applicantA, { legalName: 'Alpha' }],
    );
    const result = await db.query(
      'update public.business_setup_drafts set revision = 2 where applicant_id = $1 and revision = 1 returning revision',
      [applicantA],
    );
    assert.deepEqual(result.rows, [{ revision: 2 }]);
    assert.equal(
      (
        await db.query(
          'update public.business_setup_drafts set revision = 2 where applicant_id = $1 and revision = 1 returning revision',
          [applicantA],
        )
      ).rows.length,
      0,
    );
    await assert.rejects(db.query('delete from public.business_setup_drafts'), { code: '42501' });
    await assert.rejects(db.query('truncate public.business_setup_drafts'), { code: '42501' });
    for (const role of ['authenticated', 'anon']) {
      await db.exec(`reset role; set role ${role}`);
      await assert.rejects(db.query('select * from public.business_setup_drafts'), {
        code: '42501',
      });
      await assert.rejects(db.query('update public.business_setup_drafts set revision = 9'), {
        code: '42501',
      });
    }
  } finally {
    await db.close();
  }
});
