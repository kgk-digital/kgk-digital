#!/usr/bin/env bash
# Encrypted backup of a Supabase database (card #94).
# Usage: DATABASE_URL=... BACKUP_ENCRYPTION_KEY=... bash scripts/backup/dump.sh <file.tar.gz.gpg>
#
# The Supabase CLI runs pg_dump in the right version, and leaves out what
# Supabase itself creates in every project. The data includes the login
# accounts (schema auth). The receipts of expense claims (Storage) come from
# the Storage API, with SUPABASE_URL and SUPABASE_SECRET_KEY (storage.mjs).
# BACKUP_FILES=0 leaves them out (only for the CI test without Storage).
source "$(dirname "$0")/lib.sh"

out=${1:?Usage: dump.sh <output file>}
: "${DATABASE_URL:?DATABASE_URL is missing}" "${BACKUP_ENCRYPTION_KEY:?BACKUP_ENCRYPTION_KEY is missing}"

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/backup"

dump() {
  local file=$1
  shift
  # The CLI output can name the server: kept in a file, shown only on request.
  if ! npx supabase db dump --remote="$DATABASE_URL" --file "$work/backup/$file" "$@" >"$work/log" 2>&1; then
    [ "${SHOW_ERRORS:-}" = 1 ] && cat "$work/log" >&2
    fail "could not dump $file"
  fi
  [ -s "$work/backup/$file" ] || fail "$file is empty"
}

count_rows "$DATABASE_URL" >"$work/backup/counts.txt"
grep -q '^public\.members ' "$work/backup/counts.txt" || fail "no table public.members: is this the right database?"

dump roles.sql --role-only
dump schema.sql
# The two excluded tables belong to Supabase: nobody else may write them, so a
# restore with them fails.
dump data.sql --data-only --use-copy -x storage.buckets_vectors -x storage.vector_indexes
# Which migrations were applied, so that "supabase db push" goes on from there.
dump migrations-schema.sql --schema supabase_migrations
dump migrations-data.sql --schema supabase_migrations --data-only --use-copy
# The receipts: kept 10 years (§ 147 AO), so a backup without them is no backup.
if [ "${BACKUP_FILES:-1}" != 0 ]; then
  : "${SUPABASE_URL:?SUPABASE_URL is missing}" "${SUPABASE_SECRET_KEY:?SUPABASE_SECRET_KEY is missing}"
  mkdir "$work/backup/storage"
  node "$(dirname "$0")/storage.mjs" download "$work/backup/storage" || fail "could not download the receipts"
fi
date -u +%Y-%m-%dT%H:%M:%SZ >"$work/backup/created-at.txt"

tar -C "$work" -czf "$work/backup.tar.gz" backup
gpg_with_key --symmetric --cipher-algo AES256 --output "$out" "$work/backup.tar.gz"
echo "Encrypted backup written: $(wc -c <"$out") bytes"
