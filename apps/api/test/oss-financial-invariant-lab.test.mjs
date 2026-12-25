import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

// This lab executes pending Gate 01B SQL proposals against *in-memory* PostgreSQL only.
// It does not exercise applied Supabase migrations or production ledger behavior.
const permitted = process.env.NEPTLIUM_OSS_ALLOW_DISPOSABLE_FIN_SQL === '1';
const ownerA = '11111111-1111-4111-8111-111111111111';
const ownerB = '22222222-2222-4222-8222-222222222222';
const readProposal = name => readFile(
  new URL(`../../../docs/engineering/proposals/gate-01b/${name}`, import.meta.url), 'utf8'
);

async function createLab() {
  const db = new PGlite();
  await db.exec(await readProposal('fixture.sql'));
  await db.exec(await readProposal('ledger-hardening.sql'));
  await db.exec(`insert into auth.users(id) values ('${ownerB}')`);
  const rows = (await db.query(`
    insert into public.ledger_accounts(owner_id, account_code, asset, network, account_class)
    values
      ($1, 'capital:available', 'USDC', 'BASE', 'liability'),
      ($1, 'capital:pending', 'USDC', 'BASE', 'liability'),
      ($2, 'capital:available', 'USDC', 'BASE', 'liability'),
      ($2, 'capital:pending', 'USDC', 'BASE', 'liability'),
      ($1, 'capital:pending', 'USDC', 'OTHER', 'liability')
    returning id, owner_id, account_code, network
  `, [ownerA, ownerB])).rows;
  return {db, rows};
}
const postings = (debit, credit, amount = '900719925474099300000') => [
  { account_id: debit.id, asset: 'USDC', network: debit.network, direction: 'debit', amount_atomic: amount },
  { account_id: credit.id, asset: 'USDC', network: credit.network, direction: 'credit', amount_atomic: amount },
];
const post = (db, owner, entries, eventId = '33333333-3333-4333-8333-333333333333', reversal = null) =>
  db.query(`
    select public.post_balanced_journal($1, 'nep_oss_synthetic', $2::uuid, 'oss_request', $3::uuid, $4::jsonb) as id
  `, [owner, eventId, reversal, JSON.stringify(entries)]);

test('Gate 01B proposed journal rejects replay of same economic event without duplicating postings',
  {skip: !permitted}, async () => {
    const {db, rows} = await createLab();
    try {
      await post(db, ownerA, postings(rows[0], rows[1]));
      await assert.rejects(() => post(db, ownerA, postings(rows[0], rows[1])));
      assert.equal((await db.query('select count(*)::int as n from public.ledger_journals')).rows[0].n, 1);
      assert.equal((await db.query('select count(*)::int as n from public.ledger_postings')).rows[0].n, 2);
    } finally { await db.close(); }
  });

test('Gate 01B proposed journal fails cross-owner and cross-network attempts without persisting them',
  {skip: !permitted}, async () => {
    const {db, rows} = await createLab();
    try {
      await assert.rejects(() => post(db, ownerA, postings(rows[0], rows[2])));
      await assert.rejects(() => post(db, ownerA, postings(rows[0], rows[4])));
      assert.equal((await db.query('select count(*)::int as n from public.ledger_journals')).rows[0].n, 0);
      assert.equal((await db.query('select count(*)::int as n from public.ledger_postings')).rows[0].n, 0);
    } finally { await db.close(); }
  });

test('Gate 01B proposed journal rejects unbalanced and fractional amounts and retains exact large integers',
  {skip: !permitted}, async () => {
    const {db, rows} = await createLab();
    try {
      const wrong = postings(rows[0], rows[1]);
      wrong[1].amount_atomic = '1';
      await assert.rejects(() => post(db, ownerA, wrong));
      await assert.rejects(() => post(db, ownerA, postings(rows[0], rows[1], '1.0001')));
      await assert.rejects(() => post(db, ownerA, postings(rows[0], rows[1], '1e3')));
      await post(db, ownerA, postings(rows[0], rows[1]));
      const balances = (await db.query(`
        select account_id::text as account_id,
          coalesce(sum(case when direction = 'debit' then amount_atomic else -amount_atomic end),0)::text as atomic
        from public.ledger_postings group by account_id order by account_id
      `)).rows;
      assert.equal(balances.length, 2);
      assert.deepEqual(balances.map(x => x.atomic).sort(),
        ['-900719925474099300000', '900719925474099300000']);
    } finally { await db.close(); }
  });

test('Gate 01B proposed journal refuses reversals across owners and preserves original economic entry',
  {skip: !permitted}, async () => {
    const {db, rows} = await createLab();
    try {
      const first = (await post(db, ownerA, postings(rows[0], rows[1]))).rows[0].id;
      await assert.rejects(() => post(db, ownerB, postings(rows[2], rows[3]),
        '44444444-4444-4444-8444-444444444444', first));
      assert.equal((await db.query('select count(*)::int as n from public.ledger_journals')).rows[0].n, 1);
      assert.equal((await db.query('select count(*)::int as n from public.ledger_postings')).rows[0].n, 2);
    } finally { await db.close(); }
  });
