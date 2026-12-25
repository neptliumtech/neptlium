#!/usr/bin/env bash
# Source-only append-only migration history verification. No database access.
set -euo pipefail
export LC_ALL=C
base="${MIGRATION_TRUSTED_BASE:-}"
if [[ ! "$base" =~ ^[0-9a-f]{40}$ ]]; then
  echo "trusted base must be a full commit SHA" >&2
  exit 1
fi
if [[ "$(git rev-parse --verify --end-of-options "$base^{commit}")" != "$base" ]]; then
  echo "trusted base must identify a commit" >&2
  exit 1
fi
cd "$(git rev-parse --show-toplevel)"
manifest="supabase/migration-checksums.sha256"
[[ -d supabase && ! -L supabase && -d supabase/migrations && ! -L supabase/migrations ]] || {
  echo "Migration history must be a regular directory" >&2; exit 1;
}
[[ -f "$manifest" && ! -L "$manifest" ]] || {
  echo "Checksum manifest must be a regular file" >&2; exit 1;
}
entry_file="$(mktemp)"
base_manifest="$(mktemp)"
trap 'rm -f -- "$entry_file" "$base_manifest"' EXIT
# Fixed pathspecs. Parse NUL-delimited tree records and use only validated
# regular-file blob IDs and migration basenames. Never interpret a pathspec
# or revision expression from a filename.
git ls-tree -r -z --full-tree "$base" -- supabase/migrations/ "$manifest" > "$entry_file"
count=0
has_base_manifest=0
while IFS= read -r -d '' entry; do
  metadata="${entry%%$'\t'*}"
  path="${entry#*$'\t'}"
  if [[ ! "$metadata" =~ ^100644\ blob\ ([0-9a-f]{40})$ ]]; then
    echo "Unexpected non-regular file in trusted history" >&2; exit 1
  fi
  blob="${BASH_REMATCH[1]}"
  if [[ "$path" == "$manifest" ]]; then
    git cat-file blob "$blob" > "$base_manifest"
    has_base_manifest=1
  elif [[ "$path" =~ ^supabase/migrations/[0-9]{14}_[a-z0-9_]+\.sql$ ]]; then
    count=$((count + 1))
    [[ -e "$path" ]] || { echo "Historical migration missing or renamed" >&2; exit 1; }
    [[ -f "$path" && ! -L "$path" ]] || { echo "Historical migration must be a regular file" >&2; exit 1; }
    # Compare the actual bytes against the trusted Git blob, not a candidate
    # manifest or Git's working-tree stat cache.
    git cat-file blob "$blob" | cmp -s - "$path" || { echo "Historical migration changed" >&2; exit 1; }
    digest="$(sha256sum -- "$path")"
    digest="${digest%% *}"
    grep -Fqx -- "$digest  ${path#supabase/}" "$manifest" || {
      echo "Historical checksum missing or changed" >&2; exit 1;
    }
  else
    echo "Unexpected path in trusted migration history" >&2; exit 1
  fi
done < "$entry_file"
if [[ "$count" -eq 0 ]]; then
  echo "trusted base contains no migrations" >&2; exit 1
fi
if [[ "$has_base_manifest" -eq 1 ]]; then
  while IFS= read -r line || [[ -n "$line" ]]; do
    grep -Fqx -- "$line" "$manifest" || {
      echo "Historical manifest entry removed or changed" >&2; exit 1;
    }
  done < "$base_manifest"
fi
printf 'Verified %s historical migration blobs and checksum entries.\n' "$count"
