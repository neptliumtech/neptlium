// Generate read-only SQL for a trusted operator. No production credential in CI.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const migrations = new URL('../supabase/migrations/', import.meta.url);
const versions = readdirSync(migrations)
  .filter((name) => name.endsWith('.sql'))
  .map((name) => {
    const version = /^(\d{14})_/.exec(name)?.[1];
    if (!version) throw new Error('Invalid migration version');
    return version;
  });
if (new Set(versions).size !== versions.length) throw new Error('Duplicate migration version');

const pinned = {
  '20261206120000_fenced_provider_webhooks_and_nxn_membership.sql':
    'd79a76860a84e91489296f0adffdb276783492d20a689bbd5d8e33af63c790f9',
  '20261223043639_treasury_server_authority.sql':
    'd1984ec3a5728932c65da07a15e1b79b8ceb36e8d05fe3716eb85499d961d8bd',
  '20261228160000_alchemy_completion_scope.sql':
    '5d6d8ec599cb3df6b29b82c86f77f4422f6cd7e91bbffaab7dd003c827f1c7c4',
};
for (const [file, digest] of Object.entries(pinned)) {
  const bytes = readFileSync(new URL(file, migrations));
  if (createHash('sha256').update(bytes).digest('hex') !== digest)
    throw new Error('Migration history changed: ' + file);
}

const check = readFileSync(new URL('../checks/treasury-cutover.sql', migrations), 'utf8');
const pause = readFileSync(new URL('../checks/treasury-pause.sql', migrations), 'utf8');
export const cutover = '20261223043639';
function generate(expected, phaseCheck) {
  const forward = expected.includes(cutover) ? `
  if exists (
    select from (values
      ('20261223043639', '${Object.values(pinned)[1]}', '96e42c532bca40e1beb570cf095c1bd2290d763f77832ed900c0fc68edc3f30b'),
      ('20261228160000', '${Object.values(pinned)[2]}', 'ac65fea49096a3d1488c136d50a5db56ebae8e5875852e314153dba9da67f4e9')
    ) as trusted(version, source_hash, cli_hash)
    where not exists (
      select from supabase_migrations.schema_migrations m
      where m.version = trusted.version and array_ndims(m.statements) = 1
        and array_lower(m.statements, 1) = 1 and array_position(m.statements, null) is null
        and (
          (cardinality(m.statements) = 1
            and encode(sha256(convert_to(m.statements[1], 'UTF8')), 'hex') = trusted.source_hash)
          or encode(sha256(convert_to(to_jsonb(m.statements)::text, 'UTF8')), 'hex') = trusted.cli_hash
        )
    )
  ) then
    raise exception 'Forward migration statement mismatch';
  end if;` : '';
  return `begin isolation level repeatable read read only;
set local row_security = off;
set local lock_timeout = '2s';
set local statement_timeout = '15s';
do $history$
begin
  if (select array_agg(version::text order by version) from supabase_migrations.schema_migrations)
     is distinct from array['${expected.sort().join("','")}']::text[] then
    raise exception 'Migration version mismatch';
  end if;
  if not exists (
    select from supabase_migrations.schema_migrations
    where version = '20261206120000' and array_ndims(statements) = 1
      and array_lower(statements, 1) = 1 and array_position(statements, null) is null
      and (
        (cardinality(statements) = 1
          and encode(sha256(convert_to(statements[1], 'UTF8')), 'hex') = '${Object.values(pinned)[0]}')
        -- Pinned CLI 3.8.0 splits the same checked source in a clean replay.
        or (cardinality(statements) = 45
          and encode(sha256(convert_to(to_jsonb(statements)::text, 'UTF8')), 'hex')
            = '5c57017a8647f3854fa90b81aca6e6fb3dcca0ebd3f23d2a28cafa1a6a4377cd')
      )
  ) then
    raise exception 'Historical webhook migration mismatch';
  end if;${forward}
end
$history$;
${pause}
${phaseCheck}
rollback;`;
}

// The reduced Treasury fixture does not install the webhook schema.
export const treasuryOnlyAfter = generate(versions, check);
export const treasuryOnlyBefore = generate(
  versions.filter((version) => version < cutover),
  `do $before$
begin
  if to_regclass('public.treasury_command_tickets') is not null or exists (
    select from pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('stage_treasury_command','execute_treasury_command','treasury_ownership_message')
  ) then
    raise exception 'Unexpected partial Treasury cutover';
  end if;
end
$before$;`,
);
function completePhase(phase, before) {
  const afterCatalog = readFileSync(new URL('../checks/webhook-catalog.sql', migrations), 'utf8');
  const afterDigest = '0eb0b9cd86b95e57c5abcb7df2bf21167b94189c212ece668b12137de495bb96';
  const beforeDigest = 'd91335f93f5638ee9eb694c67625c104613917f78352864ce4842dbe9cb3dabf';
  if (afterCatalog.split(afterDigest).length !== 2) throw new Error('Completion check missing');
  const catalog = before ? afterCatalog.replace(afterDigest, beforeDigest) : afterCatalog;
  if (!phase.endsWith('rollback;')) throw new Error('Missing read-only transaction boundary');
  return phase.slice(0, -'rollback;'.length) + catalog + 'rollback;\n';
}

export const preflightSql = completePhase(treasuryOnlyBefore, true);
export const releaseSql = completePhase(treasuryOnlyAfter, false);
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && args[0] !== '--before'))
    throw new Error('Expected no argument or --before');
  process.stdout.write(args.length ? preflightSql : releaseSql);
}
