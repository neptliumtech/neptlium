import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const root = new URL('../../../supabase/', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
const hash = (s) => createHash('sha256').update(s).digest('hex');
const fixture = 'test/provider-webhook-fencing/fixture.sql';
const historical = 'migrations/20261206120000_fenced_provider_webhooks_and_nxn_membership.sql';
const candidate = 'test/provider-webhook-fencing/terminal-evidence-candidate/';

// This runs only in an ephemeral in-process database. The proposal is not a
// migration in the production directory and no target connection is constructed.
test('TEST membership evidence: historical control is RED; forward proposal preserves LIVE and terminal TEST evidence', async () => {
  const original = await read(historical);
  const seed = await read(fixture);
  assert.equal(hash(original), 'd79a76860a84e91489296f0adffdb276783492d20a689bbd5d8e33af63c790f9');
  assert.equal(hash(seed), 'a4c0591d04f76b0c17a5b326239a722a7e90e186dac6236bbd9472e0cf39f8ba');
  const forward = await read(candidate + 'proposed-forward-correction.sql');
  const assertions = (await read(candidate + 'assertions.sql')).replace(/^\\(?:set|echo)\b.*$/gm, '');
  for (const corrected of [false, true]) {
    const db = new PGlite();
    try {
      await db.exec(seed);
      await db.exec('begin;\n' + original + '\ncommit;');
      if (corrected) {
        await db.exec('begin;\n' + forward + '\ncommit;');
        await db.exec(assertions);
      } else {
        // The historical snapshot really attempts canonical TEST membership,
        // proving the same assertion is sensitive to the unfixed boundary.
        await assert.rejects(db.exec(assertions), /TEST membership evidence was not terminal evidence-only/);
        await db.exec('rollback');
      }
    } finally {
      await db.close();
    }
  }
});

// Use the same disposable-only historical control and forward proposal; the
// prior Stripe membership regression stays independent and unchanged.
test('Alchemy environment fence: historical empty TEST is RED; forward distinguishes LIVE no-match and observation', async () => {
  const original = await read(historical);
  const seed = await read(fixture);
  assert.equal(hash(original), 'd79a76860a84e91489296f0adffdb276783492d20a689bbd5d8e33af63c790f9');
  assert.equal(hash(seed), 'a4c0591d04f76b0c17a5b326239a722a7e90e186dac6236bbd9472e0cf39f8ba');
  const forward = await read(candidate + 'proposed-forward-correction.sql');
  const assertions = await read(candidate + 'alchemy-environment-assertions.sql');
  for (const corrected of [false, true]) {
    const db = new PGlite();
    try {
      await db.exec(seed);
      await db.exec('begin;\n' + original + '\ncommit;');
      if (corrected) {
        await db.exec('begin;\n' + forward + '\ncommit;');
        await db.exec(assertions);
      } else {
        await assert.rejects(db.exec(assertions), /Alchemy TEST disposition was accepted/);
        await db.exec('rollback');
      }
    } finally {
      await db.close();
    }
  }
});

// Same exact historical snapshot and disposable-only forward candidate.
test('Stripe snapshot ignore: historical actionable cancellation is RED; forward validates stored classification', async () => {
  const original = await read(historical);
  const seed = await read(fixture);
  assert.equal(hash(original), 'd79a76860a84e91489296f0adffdb276783492d20a689bbd5d8e33af63c790f9');
  assert.equal(hash(seed), 'a4c0591d04f76b0c17a5b326239a722a7e90e186dac6236bbd9472e0cf39f8ba');
  const forward = await read(candidate + 'proposed-forward-correction.sql');
  const assertions = await read(candidate + 'stripe-ignore-assertions.sql');
  for (const corrected of [false, true]) {
    const db = new PGlite();
    try {
      await db.exec(seed);
      await db.exec('begin;\n' + original + '\ncommit;');
      if (corrected) {
        await db.exec('begin;\n' + forward + '\ncommit;');
        await db.exec(assertions);
      } else {
        await assert.rejects(db.exec(assertions), /Stripe actionable ignore was accepted/);
        await db.exec('rollback');
      }
    } finally {
      await db.close();
    }
  }
});

// Same exact historical snapshot and disposable-only forward candidate.
test('Alchemy signed log: historical wrong-route observation is RED; forward binds exact signed log identity', async () => {
  const original = await read(historical);
  const seed = await read(fixture);
  assert.equal(hash(original), 'd79a76860a84e91489296f0adffdb276783492d20a689bbd5d8e33af63c790f9');
  assert.equal(hash(seed), 'a4c0591d04f76b0c17a5b326239a722a7e90e186dac6236bbd9472e0cf39f8ba');
  const forward = await read(candidate + 'proposed-forward-correction.sql');
  const assertions = await read(candidate + 'alchemy-signed-log-assertions.sql');
  for (const corrected of [false, true]) {
    const db = new PGlite();
    try {
      await db.exec(seed);
      await db.exec('begin;\n' + original + '\ncommit;');
      if (corrected) {
        await db.exec('begin;\n' + forward + '\ncommit;');
        await db.exec(assertions);
      } else {
        await assert.rejects(db.exec(assertions), /Alchemy unsigned log was accepted/);
        await db.exec('rollback');
      }
    } finally {
      await db.close();
    }
  }
});
