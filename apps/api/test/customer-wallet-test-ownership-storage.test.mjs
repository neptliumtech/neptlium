import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, access } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { CustomerWalletOwnership } from '../dist/customer-wallet-ownership.js';
import { SupabaseCustomerWalletTestOwnershipStore } from '../dist/customer-wallet-test-ownership-store.js';

const owner = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const digest = (s) => createHash('sha256').update(s).digest('hex');
const address = (n) => '0x' + n.toString(16).padStart(40, '0');
const migration = '20261219120000_customer_wallet_test_ownership_evidence.sql';

test('unmounted ownership caller verifies signature before actual disposable SQL and requires commit acknowledgment', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key);
      create table public.profiles(id uuid primary key,created_at timestamptz);
      insert into auth.users values ('${owner}');
      insert into public.profiles values ('${owner}',now());`);
    await db.exec(await readFile(new URL('../../../supabase/migrations/20260825051902_identity_principal_provider_subject_foundation.sql', import.meta.url), 'utf8'));
    await db.exec(await readFile(new URL('../../../supabase/dev-migrations/' + migration, import.meta.url), 'utf8'));
    const issued = new Date((await db.query("select date_trunc('milliseconds',clock_timestamp()) - interval '1 second' as issued")).rows[0].issued);
    const origin = 'https://ntbaoylcrwkowqqvzkno.supabase.co';
    const fields = ['p_id', 'p_principal', 'p_provider', 'p_wallet', 'p_address', 'p_chain',
      'p_environment', 'p_subject_digest', 'p_nonce', 'p_issued', 'p_expires'];
    const response = value => new Response(JSON.stringify(value), { status: 200 });
    let consumeCalls = 0;
    let loseAcknowledgment = false;
    // No network or provider calls: the injected transport maps the exact RPC
    // payload to the actual migrated disposable PostgreSQL functions under
    // service_role. This deliberately does not simulate Privy signing policy.
    const store = new SupabaseCustomerWalletTestOwnershipStore({
      environment: 'TEST', devProjectUrl: origin, serverKey: 'sb_secret_test-fixture',
    }, async (url, init) => {
      assert.equal(init.method, 'POST');
      assert.equal(init.redirect, 'error');
      assert.equal(init.headers.apikey, 'sb_secret_test-fixture');
      const payload = JSON.parse(init.body);
      await db.exec('set role service_role');
      try {
        if (url === origin + '/rest/v1/rpc/issue_customer_wallet_test_challenge') {
          assert.deepEqual(Object.keys(payload).sort(), [...fields].sort());
          await db.query('select public.issue_customer_wallet_test_challenge($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)', fields.map(key => payload[key]));
          return new Response(null, { status: 204 });
        }
        if (url === origin + '/rest/v1/rpc/find_customer_wallet_test_challenge') {
          assert.deepEqual(Object.keys(payload), ['p_id']);
          return response((await db.query('select * from public.find_customer_wallet_test_challenge($1)', [payload.p_id])).rows);
        }
        assert.equal(url, origin + '/rest/v1/rpc/consume_customer_wallet_test_challenge');
        const consumeFields = [...fields, 'p_authenticated_subject', 'p_proof_digest'];
        assert.deepEqual(Object.keys(payload).sort(), [...consumeFields].sort());
        consumeCalls++;
        const result = (await db.query('select public.consume_customer_wallet_test_challenge($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) as result', consumeFields.map(key => payload[key]))).rows[0].result;
        if (loseAcknowledgment) throw new Error('simulated lost response after disposable commit');
        return response(result);
      } finally {
        await db.exec('reset role');
      }
    });
    const signer = privateKeyToAccount(generatePrivateKey());
    const wrongSigner = privateKeyToAccount(generatePrivateKey());
    const attestation = { provider: 'fixture-provider', providerWalletId: 'wallet-first',
      supabaseSubject: owner, environment: 'TEST', chainId: 84532, address: signer.address,
      accountType: 'EOA', customerCanSign: true, delegated: false, imported: false };
    const resolver = { async resolveActivePrincipal(provider, subject) {
      return subject === owner ? { provider, providerSubject: owner, principal: { id: owner, status: 'ACTIVE' } } : null;
    } };
    const provider = { id: 'fixture-provider', async findCustomerWallet() { return { ...attestation }; } };
    const service = new CustomerWalletOwnership(resolver, provider, store, () => new Date(issued));
    const challenge = await service.issue(owner);
    const proof = await signer.signMessage({ message: challenge.message });
    await assert.rejects(service.confirm(owner, challenge.id, await wrongSigner.signMessage({ message: challenge.message })));
    attestation.customerCanSign = false;
    await assert.rejects(service.confirm(owner, challenge.id, proof));
    assert.equal(consumeCalls, 0);
    attestation.customerCanSign = true;
    assert.deepEqual(await service.confirm(owner, challenge.id, proof), {
      address: signer.address.toLowerCase(), chainId: 84532, environment: 'TEST', ownershipVerified: true,
    });
    await assert.rejects(service.confirm(owner, challenge.id, proof), /not committed/);
    assert.equal(consumeCalls, 2);
    const recorded = (await db.query('select proof_digest from public.customer_wallet_test_ownership_proofs where challenge_id=$1', [challenge.id])).rows;
    assert.deepEqual(recorded, [{ proof_digest: digest(challenge.message + '\n' + proof.toLowerCase()) }]);

    const second = privateKeyToAccount(generatePrivateKey());
    Object.assign(attestation, { address: second.address, providerWalletId: 'wallet-second' });
    const next = await service.issue(owner);
    loseAcknowledgment = true;
    await assert.rejects(service.confirm(owner, next.id, await second.signMessage({ message: next.message })), /unavailable/);
    assert.equal(consumeCalls, 3, 'ambiguous commitment must not retry automatically');
    assert.equal((await db.query('select count(*)::int as n from public.customer_wallet_test_ownership_proofs')).rows[0].n, 2);
  } finally {
    await db.close();
  }
});

test('TEST wallet ownership evidence has no canonical migration entry', async () => {
  await assert.rejects(
    access(new URL('../../../supabase/migrations/' + migration, import.meta.url)),
    (err) => err.code === 'ENOENT',
  );
});

test('isolated PostgreSQL: wallet challenge identity, exact proof, uniqueness and privileges', async (t) => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key);
      create table public.profiles(id uuid primary key,created_at timestamptz);
      insert into auth.users values ('${owner}'),('${other}');
      insert into public.profiles values ('${owner}',now()),('${other}',now());`);
    await db.exec(
      await readFile(
        new URL('../../../supabase/migrations/20260825051902_identity_principal_provider_subject_foundation.sql', import.meta.url),
        'utf8',
      ),
    );
    await db.exec(
      await readFile(new URL('../../../supabase/dev-migrations/' + migration, import.meta.url), 'utf8'),
    );
    // Derive fixture times from database time, not a synthetic application clock.
    const make = async (n, principal = owner, overrides = {}) => {
      const time = (await db.query("select date_trunc('milliseconds',clock_timestamp()) - interval '1 second' as issued")).rows[0].issued;
      const issued = new Date(time);
      return {
        id: n.toString(16).padStart(48, '0'), principal, provider: 'fixture-provider',
        wallet: 'fixture-wallet-' + n, address: address(n), chain: 84532, environment: 'TEST',
        subjectDigest: digest(principal), nonce: digest('nonce-' + n), issued: issued.toISOString(),
        expires: new Date(issued.getTime() + 300_000).toISOString(), ...overrides,
      };
    };
    const args = (c) => [c.id, c.principal, c.provider, c.wallet, c.address, c.chain,
      c.environment, c.subjectDigest, c.nonce, c.issued, c.expires];
    const issue = (c) => db.query('select public.issue_customer_wallet_test_challenge($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)', args(c));
    const consume = async (c, subject = owner, proof = digest('fixture-proof')) => {
      const r = await db.query('select public.consume_customer_wallet_test_challenge($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) as result', [...args(c), subject, proof]);
      return r.rows[0].result;
    };
    const rows = async (table) => (await db.query('select count(*)::int as n from public.' + table)).rows[0].n;
    const first = await make(1);

    await t.test('inactive, foreign digest, mainnet, future and invalid TTL cannot issue', async () => {
      await assert.rejects(issue({ ...first, subjectDigest: digest(other) }));
      await assert.rejects(issue({ ...first, environment: 'LIVE' }));
      await assert.rejects(issue({ ...first, chain: 8453 }));
      await assert.rejects(issue({ ...first, address: address(0) }));
      const future = new Date(Date.now() + 600_000);
      await assert.rejects(issue({ ...first, issued: future.toISOString(), expires: new Date(future.getTime() + 300_000).toISOString() }));
      await assert.rejects(issue({ ...first, expires: new Date(Date.parse(first.issued) + 300_001).toISOString() }));
      await db.exec(`update public.identity_principals set status='SUSPENDED',suspended_at=now() where id='${owner}'`);
      await assert.rejects(issue(first));
      await db.exec(`update public.identity_principals set status='ACTIVE',suspended_at=null where id='${owner}'`);
      assert.equal(await rows('customer_wallet_test_challenges'), 0);
    });
    await t.test('service-only exact challenge and single committed proof', async () => {
      await db.exec('set role service_role');
      await issue(first);
      const found = (await db.query('select * from public.find_customer_wallet_test_challenge($1)', [first.id])).rows;
      assert.equal(found.length, 1);
      assert.equal(found[0].principal_id, owner);
      assert.equal(found[0].provider_wallet_id, first.wallet);
      assert.equal(found[0].subject_digest, first.subjectDigest);
      assert.equal(new Date(found[0].issued_at).toISOString(), first.issued);
      assert.equal(await consume({ ...first, wallet: 'forged-wallet' }), 'CONFLICT');
      assert.equal(await consume({ ...first, nonce: digest('forged') }), 'CONFLICT');
      assert.equal(await consume(first, other), 'INACTIVE');
      assert.equal(await consume(first, owner, 'bad'), 'CONFLICT');
      assert.equal(await consume(first), 'BOUND');
      assert.equal(await consume(first), 'CONSUMED');
      await db.exec('reset role');
      assert.equal(await rows('customer_wallet_test_ownership_proofs'), 1);
    });
    await t.test('second principal cannot claim address or provider wallet ID', async () => {
      const sameAddress = await make(2, other, { address: first.address });
      const sameWallet = await make(3, other, { wallet: first.wallet });
      await issue(sameAddress);
      await issue(sameWallet);
      assert.equal(await consume(sameAddress, other), 'CONFLICT');
      assert.equal(await consume(sameWallet, other), 'CONFLICT');
      assert.equal(await rows('customer_wallet_test_ownership_proofs'), 1);
      assert.equal((await db.query('select count(*)::int as n from public.customer_wallet_test_challenges where consumed_at is not null')).rows[0].n, 1);
    });
    await t.test('revoked subject, suspended principal and missing auth user fail closed', async () => {
      const pending = await make(4, other);
      await issue(pending);
      await db.exec(`update public.identity_provider_subjects set status='REVOKED',revoked_at=now() where principal_id='${other}'`);
      assert.equal(await consume(pending, other), 'INACTIVE');
      await db.exec(`update public.identity_provider_subjects set status='ACTIVE',revoked_at=null where principal_id='${other}'; update public.identity_principals set status='SUSPENDED',suspended_at=now() where id='${other}'`);
      assert.equal(await consume(pending, other), 'INACTIVE');
      await db.exec(`update public.identity_principals set status='ACTIVE',suspended_at=null where id='${other}'; delete from auth.users where id='${other}'`);
      assert.equal(await consume(pending, other), 'INACTIVE');
      assert.equal(await rows('customer_wallet_test_ownership_proofs'), 1);
    });
    await t.test('database expiry denies consumption even when the caller provides original timestamps', async () => {
      const expired = await make(5);
      const start = new Date(Date.now() - 600_000);
      expired.issued = start.toISOString();
      expired.expires = new Date(start.getTime() + 300_000).toISOString();
      await assert.rejects(issue(expired));
      // Owner-only fixture insertion models a previously issued challenge after time passed.
      await db.query('insert into public.customer_wallet_test_challenges(id,principal_id,provider,provider_wallet_id,address,chain_id,environment,subject_digest,nonce,issued_at,expires_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)', args(expired));
      assert.equal(await consume(expired), 'EXPIRED');
    });
    await t.test('rolling back BOUND restores the unconsumed challenge and removes its proof', async () => {
      const candidate = await make(6);
      await db.exec('set role service_role');
      await issue(candidate);
      await db.exec('begin');
      try {
        assert.equal(await consume(candidate), 'BOUND');
      } finally {
        await db.exec('rollback');
      }
      assert.equal((await db.query('select consumed_at from public.find_customer_wallet_test_challenge($1)', [candidate.id])).rows[0].consumed_at, null);
      await db.exec('reset role');
      assert.equal(await rows('customer_wallet_test_ownership_proofs'), 1);
    });
    await t.test('browser roles have no table or RPC access; server cannot bypass RPC writes', async () => {
      for (const [role, fixture] of [['anon', 7], ['authenticated', 8]]) {
        const candidate = await make(fixture);
        await db.exec('set role ' + role);
        await assert.rejects(db.query('select * from public.customer_wallet_test_ownership_proofs'), { code: '42501' });
        await assert.rejects(db.query('select * from public.customer_wallet_test_challenges'), { code: '42501' });
        await assert.rejects(db.query('select * from public.find_customer_wallet_test_challenge($1)', [first.id]), { code: '42501' });
        await assert.rejects(issue(candidate), { code: '42501' });
        await assert.rejects(consume(first), { code: '42501' });
        await db.exec('reset role');
      }
      await db.exec('set role service_role');
      await assert.rejects(db.exec('delete from public.customer_wallet_test_ownership_proofs'), { code: '42501' });
      await assert.rejects(db.exec('update public.customer_wallet_test_challenges set consumed_at=null'), { code: '42501' });
      await db.exec('reset role');
      assert.equal(await rows('customer_wallet_test_ownership_proofs'), 1);
    });
  } finally {
    await db.close();
  }
});
