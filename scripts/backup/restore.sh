#!/usr/bin/env bash
# Restores an encrypted backup into an EMPTY Supabase database (card #94),
# then compares the number of rows of every table with the original.
# Usage: DATABASE_URL=... BACKUP_ENCRYPTION_KEY=... bash scripts/backup/restore.sh <file.tar.gz.gpg>
source "$(dirname "$0")/lib.sh"

in=${1:?Usage: restore.sh <backup file>}
: "${DATABASE_URL:?DATABASE_URL is missing}" "${BACKUP_ENCRYPTION_KEY:?BACKUP_ENCRYPTION_KEY is missing}"
[ -f "$in" ] || fail "file not found: $in"

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Never over existing data.
tables=$(psql "$DATABASE_URL" --no-psqlrc --tuples-only --no-align --command \
  "select count(*) from information_schema.tables where table_schema = 'public'")
[ "$tables" = 0 ] || fail "the target database is not empty ($tables tables in public). Use a new project."

gpg_with_key --decrypt --output "$work/backup.tar.gz" "$in" 2>/dev/null || fail "cannot decrypt: wrong key or damaged file"
tar -C "$work" -xzf "$work/backup.tar.gz"

# A new Supabase project gives visitors and members every right on each new
# table and function of public. The backup only says which rights to add, so
# the rights our migrations took away would come back. Switch that off first:
# the backup adds the exact rights, and switches it on again at its end.
cat >"$work/backup/no-default-rights.sql" <<'SQL'
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated, service_role;
SQL

# All or nothing. replica: no trigger runs, so the audit log gets no new entry.
if ! (cd "$work/backup" && psql "$DATABASE_URL" --no-psqlrc --quiet --single-transaction --set ON_ERROR_STOP=1 \
  --file roles.sql --file no-default-rights.sql --file schema.sql --file migrations-schema.sql \
  --command 'set session_replication_role = replica' \
  --file data.sql --file migrations-data.sql) >"$work/log" 2>&1; then
  # An SQL error can quote a row with personal data: shown only on request.
  [ "${SHOW_ERRORS:-}" = 1 ] && cat "$work/log" >&2
  fail "restore failed, nothing was changed. Run again with SHOW_ERRORS=1 on your own computer to see why."
fi

count_rows "$DATABASE_URL" >"$work/counts.txt"
diff "$work/backup/counts.txt" "$work/counts.txt" >/dev/null || fail "the restored tables do not have the same number of rows"
echo "Restored the backup of $(cat "$work/backup/created-at.txt"): $(wc -l <"$work/counts.txt") tables, same number of rows"
