# Shared by the backup scripts (card #94). Source it, do not run it.
set -euo pipefail
umask 077 # files for this user only

fail() {
  echo "ERROR: $*" >&2
  exit 1
}

# gpg reads the key from a file descriptor: it never shows in the process list.
gpg_with_key() {
  [ "${#BACKUP_ENCRYPTION_KEY}" -ge 32 ] || fail "BACKUP_ENCRYPTION_KEY needs at least 32 characters"
  gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 "$@" 3<<<"$BACKUP_ENCRYPTION_KEY"
}

# Rows per table, to compare a restored database with the original. Our own
# tables and the login accounts; the other tables of Supabase belong to it.
count_rows() {
  psql "$1" --no-psqlrc --quiet --tuples-only --no-align --set ON_ERROR_STOP=1 --command "
    select format('%I.%I', table_schema, table_name) || ' ' || (xpath('/row/n/text()',
      query_to_xml(format('select count(*) as n from %I.%I', table_schema, table_name), false, true, '')))[1]
    from information_schema.tables
    where table_type = 'BASE TABLE'
      and (table_schema = 'public'
        or (table_schema = 'auth' and table_name in ('users', 'identities', 'mfa_factors')))
    order by 1"
}
