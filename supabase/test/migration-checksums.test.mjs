import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, lstatSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync, renameSync, constants, openSync, fstatSync, closeSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const supabase = new URL('../', import.meta.url);
const migrations = new URL('migrations/', supabase);
const manifest = new URL('migration-checksums.sha256', supabase);
assert.ok(lstatSync(resolve(fileURLToPath(supabase))).isDirectory(), 'Supabase must be a regular directory');
assert.ok(lstatSync(resolve(fileURLToPath(migrations))).isDirectory(), 'Migrations must be a regular directory');

// Open once without following a final-component symlink, validate the opened
// object and read that same descriptor. Never check one path and reopen it to
// consume bytes from a potentially different object.
function readRegularFile(path) {
  assert.ok(constants.O_NOFOLLOW && constants.O_NONBLOCK, 'Migration checks require no-follow and nonblocking file opens');
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    assert.ok(fstatSync(fd).isFile(), 'Migration evidence must be a regular file');
    return readFileSync(fd);
  } finally {
    closeSync(fd);
  }
}

// SHA-256 of the single statement Production (udghxwlhztwxvkjaefjh) and Dev
// (ntbaoylcrwkowqqvzkno) record for 20261206120000 in
// supabase_migrations.schema_migrations, read on 2026-12-10.
const HOSTED_20261206120000 = 'd79a76860a84e91489296f0adffdb276783492d20a689bbd5d8e33af63c790f9';

const recorded = readRegularFile(manifest).toString('utf8')
  .trimEnd()
  .split('\n')
  .map((line) => {
    const match = line.match(/^([0-9a-f]{64}) {2}migrations\/(\d{14}_[a-z0-9_]+\.sql)$/);
    if (!match) throw new Error('malformed checksum line');
    return { sha256: match[1], file: match[2] };
  });

const sha256 = (file) => {
  if (!/^\d{14}_[a-z0-9_]+\.sql$/.test(file)) throw new Error('Unexpected migration filename');
  const path = new URL(file, migrations);
  return createHash('sha256').update(readRegularFile(path)).digest('hex');
};

test('checksum inputs accept ordinary files and reject identical-byte symlinks and directories', () => {
  const root = mkdtempSync(join(tmpdir(), 'neptlium-checksum-input-'));
  try {
    const source = join(root, 'regular');
    const link = join(root, 'linked');
    writeFileSync(source, 'select 1;\n');
    symlinkSync(source, link);
    assert.equal(readRegularFile(source).toString('utf8'), 'select 1;\n');
    assert.throws(() => readRegularFile(link), { code: 'ELOOP' });
    assert.throws(() => readRegularFile(root), /must be a regular file/);
    rmSync(source);
    assert.throws(() => readRegularFile(source), { code: 'ENOENT' });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('recorded migrations are byte-identical to their recorded checksums', () => {
  for (const { sha256: expected, file } of recorded) assert.equal(sha256(file), expected, file);
});

test('every migration file has exactly one recorded checksum', () => {
  const files = readdirSync(migrations).filter((name) => name.endsWith('.sql')).sort();
  for (const name of files) assert.match(name, /^\d{14}_[a-z0-9_]+\.sql$/, 'Unexpected migration filename');
  assert.deepEqual(recorded.map(({ file }) => file).sort(), files);
  assert.equal(new Set(files.map((name) => name.slice(0, 14))).size, files.length, 'duplicate version');
});

test('20261206120000 matches the statement recorded in Production and Dev', () => {
  const entry = recorded.find(({ file }) => file.startsWith('20261206120000_'));
  assert.equal(entry?.sha256, HOSTED_20261206120000);
});

// Test the same standalone history verifier invoked by CI. The trusted
// revision is handed to the shell verifier through its validated environment
// contract, not interpolated into a JavaScript subprocess command.
const historyPath = 'supabase/migrations/';
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const verifier = fileURLToPath(new URL('verify-migration-history.sh', import.meta.url));
function verifyAppendOnlyHistory(root, trustedBase) {
  return execFileSync('bash', [verifier], {
    cwd: root,
    env: { ...process.env, MIGRATION_TRUSTED_BASE: trustedBase },
    stdio: 'pipe',
    maxBuffer: 1024 * 1024,
  });
}

test('append-only guard rejects simultaneous migration and checksum edits, deletions and renames', () => {
  const root = mkdtempSync(join(tmpdir(), 'neptlium-history-'));
  const original = '20260101000000_original.sql';
  const added = '20260102000000_forward.sql';
  const originalPath = join(root, historyPath, original);
  const manifest = join(root, 'supabase', 'migration-checksums.sha256');
  const line = (sql, name) => digest(Buffer.from(sql)) + '  migrations/' + name + '\n';
  const git = (...args) => execFileSync('git', args, { cwd: root }).toString().trim();
  try {
    mkdirSync(join(root, historyPath), { recursive: true });
    writeFileSync(originalPath, 'select 1;\n');
    writeFileSync(manifest, line('select 1;\n', original));
    git('init', '-q');
    git('add', 'supabase');
    git('-c', 'user.name=Migration fixture', '-c', 'user.email=fixture@invalid', 'commit', '-qm', 'trusted fixture');
    const base = git('rev-parse', 'HEAD');
    verifyAppendOnlyHistory(root, base);
    writeFileSync(join(root, historyPath, added), 'select 2;\n');
    writeFileSync(manifest, line('select 1;\n', original) + line('select 2;\n', added));
    verifyAppendOnlyHistory(root, base);
    writeFileSync(originalPath, 'select 9;\n');
    writeFileSync(manifest, line('select 9;\n', original) + line('select 2;\n', added));
    assert.throws(() => verifyAppendOnlyHistory(root, base), /Historical migration changed/);
    writeFileSync(originalPath, 'select 1;\n');
    writeFileSync(manifest, line('select 2;\n', added));
    assert.throws(() => verifyAppendOnlyHistory(root, base), /Historical checksum missing/);
    rmSync(originalPath);
    assert.throws(() => verifyAppendOnlyHistory(root, base), /Historical migration missing or renamed/);
    writeFileSync(join(root, historyPath, '20260101000000_renamed.sql'), 'select 1;\n');
    writeFileSync(manifest, line('select 1;\n', '20260101000000_renamed.sql') + line('select 2;\n', added));
    assert.throws(() => verifyAppendOnlyHistory(root, base), /Historical migration missing or renamed/);
    symlinkSync(join(root, historyPath, '20260101000000_renamed.sql'), originalPath);
    assert.throws(() => verifyAppendOnlyHistory(root, base), /Historical migration must be a regular file/);
    rmSync(originalPath);
    writeFileSync(originalPath, 'select 1;\n');
    writeFileSync(manifest, line('select 1;\n', original) + line('select 2;\n', added));
    rmSync(join(root, historyPath, '20260101000000_renamed.sql'));
    assert.throws(() => verifyAppendOnlyHistory(root, '--help'), /full commit SHA/);
    assert.throws(() => verifyAppendOnlyHistory(root, 'main'), /full commit SHA/);
    verifyAppendOnlyHistory(root, base);
    const actualMigrationDir = join(root, 'migration-backup');
    renameSync(join(root, historyPath), actualMigrationDir);
    symlinkSync(actualMigrationDir, resolve(root, historyPath));
    assert.throws(() => verifyAppendOnlyHistory(root, base), /Migration history must be a regular directory/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
