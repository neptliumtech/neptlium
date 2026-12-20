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
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

// Only these two fixed repository-relative paths are passed to Git. No
// filename from the trusted tree is ever used as a filesystem path or Git
// revision expression. Use literal blob object identities to compare bytes.
function verifyAppendOnlyHistory(root, trustedBase) {
  if (typeof trustedBase !== 'string' || !/^[0-9a-f]{40}$/.test(trustedBase)) {
    throw new Error('trusted base must be a full commit SHA');
  }
  const options = { cwd: root, maxBuffer: 32 * 1024 * 1024 };
  const resolved = execFileSync('git', ['rev-parse', '--verify', '--end-of-options', trustedBase + '^{commit}'], options);
  assert.equal(resolved.toString().trim(), trustedBase, 'trusted base must identify a commit');
  const entries = execFileSync('git', ['ls-tree', '-r', '-z', '--full-tree', trustedBase,
    '--', 'supabase/migrations/', 'supabase/migration-checksums.sha256'], options)
    .toString('utf8').split('\0').filter(Boolean);
  const baseMigrations = new Map();
  let baseManifestBlob = null;
  for (const entry of entries) {
    const match = /^100644 blob ([0-9a-f]{40})\t(supabase\/migrations\/(\d{14}_[a-z0-9_]+\.sql)|supabase\/migration-checksums\.sha256)$/.exec(entry);
    if (!match) throw new Error('Unexpected path or non-regular file in trusted history');
    if (match[3]) baseMigrations.set(match[3], match[1]);
    else baseManifestBlob = match[1];
  }
  assert.ok(baseMigrations.size, 'trusted base contains no migrations');

  const supabaseDir = join(root, 'supabase');
  const migrationDir = join(root, 'supabase', 'migrations');
  assert.ok(lstatSync(supabaseDir).isDirectory(), 'Supabase must be a regular directory');
  assert.ok(lstatSync(migrationDir).isDirectory(), 'Migration history must be a regular directory');
  const currentManifestPath = join(root, 'supabase', 'migration-checksums.sha256');
  assert.ok(lstatSync(currentManifestPath).isFile(), 'Checksum manifest must be a regular file');
  const candidateManifest = new Set(readFileSync(currentManifestPath, 'utf8').trimEnd().split('\n'));

  // Enumerate candidate files independently; never resolve a filename from a
  // Git object or an arbitrary revision into the current checkout.
  const candidateFiles = new Map();
  for (const name of readdirSync(migrationDir)) {
    if (!/^\d{14}_[a-z0-9_]+\.sql$/.test(name)) {
      throw new Error('Unexpected filename in migration directory');
    }
    const candidatePath = join(migrationDir, name);
    assert.ok(lstatSync(candidatePath).isFile(), 'Historical migration must be a regular file: ' + name);
    const bytes = readFileSync(candidatePath);
    const gitBlob = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
    candidateFiles.set(name, { gitBlob, sha256: digest(bytes) });
  }
  for (const [name, oldBlob] of baseMigrations) {
    const candidate = candidateFiles.get(name);
    assert.ok(candidate, 'Historical migration missing or renamed: ' + name);
    assert.equal(candidate.gitBlob, oldBlob, 'Historical migration changed: ' + name);
    assert.ok(candidateManifest.has(candidate.sha256 + '  migrations/' + name),
      'Historical checksum missing or changed: ' + name);
  }
  if (baseManifestBlob !== null) {
    // The hash is parsed from an exact Git blob record and constrained again
    // before calling the fixed cat-file subcommand.
    if (!/^[0-9a-f]{40}$/.test(baseManifestBlob)) throw new Error('Invalid trusted manifest blob');
    const oldManifest = execFileSync('git', ['cat-file', 'blob', baseManifestBlob], options)
      .toString('utf8').trimEnd().split('\n');
    for (const line of oldManifest) assert.ok(candidateManifest.has(line),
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
  const manifest = join(root, 'supabase', 'migration-checksums.sha256');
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
    rmSync(originalPath);
    writeFileSync(originalPath, 'select 1;\n');
    writeFileSync(manifest, line('select 1;\n', original) + line('select 2;\n', added));
    const unexpected = join(root, historyPath, 'unexpected.sql');
    writeFileSync(unexpected, 'select 1;\n');
    assert.throws(() => verifyAppendOnlyHistory(root, base), /Unexpected filename/);
    rmSync(unexpected);
    rmSync(join(root, historyPath, '20260101000000_renamed.sql'));
    assert.throws(() => verifyAppendOnlyHistory(root, '--help'), /full commit SHA/);
    assert.throws(() => verifyAppendOnlyHistory(root, 'main'), /full commit SHA/);
    verifyAppendOnlyHistory(root, base);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
