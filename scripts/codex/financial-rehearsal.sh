#!/usr/bin/env bash
set -euo pipefail
root="$PWD"
work=$(mktemp -d)
curl --fail --silent --show-error --location --max-time 120 https://github.com/supabase/cli/releases/download/v3.8.0/supabase_3.8.0_linux_amd64.tar.gz -o "$work/cli.tar.gz"
echo "2400039a779e802bd6b347e153162b6bc22e9961d160e3fabe14d032a9dffc96  $work/cli.tar.gz" | sha256sum -c -
tar -xzf "$work/cli.tar.gz" -C "$work" supabase
cli="$work/supabase"
mkdir "$work/project"
cd "$work/project"
unset SUPABASE_ACCESS_TOKEN SUPABASE_DB_PASSWORD DATABASE_URL PGHOST PGPORT PGUSER PGPASSWORD PGSERVICE PGOPTIONS
"$cli" --version
"$cli" init --help
"$cli" init
"$cli" start --help
"$cli" stop --help
trap '"$cli" stop --no-backup' EXIT
mkdir -p supabase/migrations
cp "$root"/supabase/migrations/*.sql supabase/migrations/
sha256sum supabase/migrations/*.sql
"$cli" start
"$cli" migration list --help
"$cli" migration list --local
export PGHOST=127.0.0.1 PGPORT=54322 PGUSER=postgres PGPASSWORD=postgres PGDATABASE=postgres
psql -X -v ON_ERROR_STOP=1 -c 'select version()'
psql -X -v ON_ERROR_STOP=1 -f "$root/supabase/test/ledger-integrity/full-schema-grants.sql"
candidate=supabase/migrations/20261229053204_financial_integrity_and_account_concurrency.sql
cp "$root/docs/financial/20261229053204_financial_integrity_and_account_concurrency.sql" "$candidate"
sha256sum "$candidate"
"$cli" migration up --help
"$cli" migration up --local
"$cli" migration list --local
psql -X -v ON_ERROR_STOP=1 -f "$root/supabase/test/ledger-integrity/full-schema-grants.sql"
python3 "$root/supabase/test/ledger-integrity/first-account-concurrency.py"
psql -X -v ON_ERROR_STOP=1 -f "$root/supabase/test/ledger-integrity/full-schema-lifecycle.sql"
psql -X -v ON_ERROR_STOP=1 -f "$root/supabase/test/ledger-integrity/full-schema-journal.sql"
psql -X -v ON_ERROR_STOP=1 -f "$root/supabase/test/ledger-integrity/full-schema-concurrency-seed.sql"
python3 "$root/supabase/test/ledger-integrity/full-schema-concurrency.py"
echo 'PASS: local migration replay and consolidated candidate grant checks'
