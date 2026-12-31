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
};
for (const [file, digest] of Object.entries(pinned)) {
  const bytes = readFileSync(new URL(file, migrations));
  if (createHash('sha256').update(bytes).digest('hex') !== digest)
    throw new Error('Migration history changed: ' + file);
}

const check = readFileSync(new URL('../checks/treasury-cutover.sql', migrations), 'utf8');
export const releaseSql = `begin isolation level repeatable read read only;
set local row_security = off;
do $history$
begin
  if (select array_agg(version::text order by version) from supabase_migrations.schema_migrations)
     is distinct from array['${versions.sort().join("','")}']::text[] then
    raise exception 'Migration version mismatch';
  end if;
  if not exists (
    select from supabase_migrations.schema_migrations
    where version = '20261206120000' and cardinality(statements) = 1
      and encode(sha256(convert_to(statements[1], 'UTF8')), 'hex') = '${Object.values(pinned)[0]}'
  ) then
    raise exception 'Historical webhook migration mismatch';
  end if;
end
$history$;
${check}
rollback;`;
if (process.argv[1] === fileURLToPath(import.meta.url)) process.stdout.write(releaseSql + '\n');
