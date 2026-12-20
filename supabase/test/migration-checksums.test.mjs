import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, lstatSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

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

// Compare candidate bytes and manifest against a trusted Git revision, not just
// against a manifest supplied by the candidate. The CI caller supplies the
// immutable pull-request base SHA. The first manifest may not exist on base.
const historyPath = 'supabase/migrations/';
const manifestPath = 'supabase/migration-checksums.sha256';
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

function verifyAppendOnlyHistory(root, trustedBase) {
  assert.match(trustedBase, /^[0-9a-f]{40}$/, 'trusted base must be a full commit SHA');
  const git = (...args) => execFileSync('git', ['-C', root, ...args], {
    maxBuffer: 32 * 1024 * 1024,
  });
  assert.equal(git('rev-parse', '--verify', trustedBase + '^{commit}').toString().trim(),
    trustedBase, 'trusted base must identify a commit');
  const basePaths = git('ls-tree', '-r', '-z', '--name-only', trustedBase, '--', historyPath, manifestPath)
    .toString('utf8').split('\0').filter(Boolean);
  assert.ok(lstatSync(join(root, manifestPath)).isFile(), 'Checksum manifest must be a regular file');
  const candidateManifest = readFileSync(join(root, manifestPath), 'utf8').trimEnd().split('\n');
  const baseMigrations = basePaths.filter((path) => path.startsWith(historyPath) && path.endsWith('.sql'));
  assert.ok(baseMigrations.length, 'trusted base contains no migrations');
  for (const path of baseMigrations) {
    const old = git('show', trustedBase + ':' + path);
    let candidate;
    try {
      const candidatePath = join(root, path);
      assert.ok(lstatSync(candidatePath).isFile(), 'Historical migration must be a regular file: ' + path);
      candidate = readFileSync(candidatePath);
    }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      assert.fail('Historical migration missing or renamed: ' + path);
    }
    assert.equal(digest(candidate), digest(old), 'Historical migration changed: ' + path);
    assert.ok(candidateManifest.includes(digest(old) + '  ' + path.slice('supabase/'.length)),
      'Historical checksum missing or changed: ' + path);
  }
  if (basePaths.includes(manifestPath)) {
    const oldManifest = git('show', trustedBase + ':' + manifestPath).toString('utf8').trimEnd().split('\n');
    for (const line of oldManifest) assert.ok(candidateManifest.includes(line),
      'Historical manifest entry removed or changed: ' + line);
  }
}

if (process.env.MIGRATION_TRUSTED_BASE) {
  test('trusted-base migration history and checksum entries are append-only', () => {
    verifyAppendOnlyHistory(fileURLToPath(new URL('../', supabase)), process.env.MIGRATION_TRUSTED_BASE);
  });
}

test('append-only guard rejects simultaneous migration and checksum edits, deletions and renames', () => {
  const root = mkdtempSync(join(tmpdir(), 'neptlium-history-'));
  const original = '20260101000000_original.sql';
  const added = '20260102000000_forward.sql';
  const originalPath = join(root, historyPath, original);
  const manifest = join(root, manifestPath);
  const line = (sql, name) => digest(Buffer.from(sql)) + '  migrations/' + name + '\n';
  const git = (...args) => execFileSync('git', ['-C', root, ...args]).toString().trim();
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
    assert.throws(() => verifyAppendOnlyHistory(root, 'main'), /full commit SHA/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
