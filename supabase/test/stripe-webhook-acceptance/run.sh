#!/usr/bin/env bash
# Stripe snapshot webhook acceptance on an isolated local Supabase stack.
# Usage: bash supabase/test/stripe-webhook-acceptance/run.sh <apps/api dist dir> <plan> [build id]
#   Requires `supabase start` in a disposable project with the migrations under test applied.
#   ACCEPT_DB_CONTAINER overrides the database container (default: the only supabase_db_* container).
set -euo pipefail
dist=${1:?apps/api dist directory}
plan=${2:?bound plan, e.g. premium}
build=${3:-unspecified}
here=$(cd "$(dirname "$0")" && pwd)
container=${ACCEPT_DB_CONTAINER:-$(docker ps --format '{{.Names}}' | grep '^supabase_db_' | head -1)}
[ -n "$container" ] || { echo "No local supabase_db_* container is running" >&2; exit 2; }
status=$(cd "${ACCEPT_SUPABASE_PROJECT:-.}" && npx -y supabase@latest status -o env)
url=$(printf '%s\n' "$status" | sed -n 's/^API_URL="\(.*\)"$/\1/p')
key=$(printf '%s\n' "$status" | sed -n 's/^SERVICE_ROLE_KEY="\(.*\)"$/\1/p')
docker exec -i "$container" psql -U postgres -v plan="$plan" -q < "$here/seed.sql"
ACCEPT_API_DIST="$dist" ACCEPT_PLAN="$plan" ACCEPT_BUILD_ID="$build" \
ACCEPT_SUPABASE_URL="$url" ACCEPT_SERVICE_KEY="$key" \
ACCEPT_PSQL="docker exec -i $container psql -U postgres -At -q" \
  node "$here/acceptance.mjs"
