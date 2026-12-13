import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';

const supabase = new URL('../', import.meta.url);
const migrations = new URL('migrations/', supabase);

// SHA-256 of the single statement Production (udghxwlhztwxvkjaefjh) and Dev
// (ntbaoylcrwkowqqvzkno) record for 20261206120000 in
// supabase_migrations.schema_migrations, read on 2026-12-10.
const HOSTED_20261206120000 = 'd79a76860a84e91489296f0adffdb276783492d20a689bbd5d8e33af63c790f9';

const recorded = readFileSync(new URL('migration-checksums.sha256', supabase), 'utf8')
  .trimEnd()
  .split('\n')
  .map((line) => {
    const match = line.match(/^([0-9a-f]{64}) {2}migrations\/(\d{14}_[a-z0-9_]+\.sql)$/);
    assert.ok(match, `malformed checksum line: ${line}`);
    return { sha256: match[1], file: match[2] };
  });

const sha256 = (file) => createHash('sha256').update(readFileSync(new URL(file, migrations))).digest('hex');

test('recorded migrations are byte-identical to their recorded checksums', () => {
  for (const { sha256: expected, file } of recorded) assert.equal(sha256(file), expected, file);
});

test('every migration file has exactly one recorded checksum', () => {
  const files = readdirSync(migrations).filter((name) => name.endsWith('.sql')).sort();
  assert.deepEqual(recorded.map(({ file }) => file).sort(), files);
  assert.equal(new Set(files.map((name) => name.slice(0, 14))).size, files.length, 'duplicate version');
});

test('20261206120000 matches the statement recorded in Production and Dev', () => {
  const entry = recorded.find(({ file }) => file.startsWith('20261206120000_'));
  assert.equal(entry?.sha256, HOSTED_20261206120000);
});
