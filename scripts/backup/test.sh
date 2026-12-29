#!/usr/bin/env bash
# CI: backs up a local database with made-up data, restores it into an empty
# one and compares both (card #94). Needs Docker and a free port 54322.
source "$(dirname "$0")/lib.sh"
here=$(dirname "$0")
export DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres
export BACKUP_ENCRYPTION_KEY=only-for-this-test-0123456789-0123456789
export SHOW_ERRORS=1 # made-up data only
export BACKUP_FILES=0 # only the database runs here, without the Storage API
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Everything the restore must bring back, beyond the number of rows.
fingerprint() {
  psql "$DATABASE_URL" --no-psqlrc --tuples-only --no-align --set ON_ERROR_STOP=1 --command "
    select 'member ' || md5(m::text) from public.members m;
    select 'user ' || email from auth.users;
    select 'audit ' || count(*) from public.audit_log;
    select 'migration ' || version from supabase_migrations.schema_migrations order by 1;
    select 'policy ' || tablename || ' ' || policyname || ' ' || md5(coalesce(qual, '') || coalesce(with_check, ''))
      from pg_policies where schemaname = 'public' order by 1;
    select 'rls ' || relname from pg_class where relnamespace = 'public'::regnamespace and relrowsecurity order by 1;
    select 'trigger ' || tgrelid::regclass || ' ' || tgname from pg_trigger t join pg_class c on c.oid = tgrelid
      where not tgisinternal and c.relnamespace = 'public'::regnamespace order by 1;
    select 'grant ' || table_name || ' ' || grantee || ' ' || privilege_type from information_schema.role_table_grants
      where table_schema = 'public' and grantee in ('anon', 'authenticated', 'service_role') order by 1;
    select 'column ' || table_name || '.' || column_name || ' ' || grantee || ' ' || privilege_type
      from information_schema.role_column_grants
      where table_schema = 'public' and grantee in ('anon', 'authenticated', 'service_role') order by 1;
    select 'default ' || d.defaclrole::regrole || ' ' || d.defaclobjtype::text || ' ' || a.grantee::regrole || ' ' || a.privilege_type
      from pg_default_acl d, aclexplode(d.defaclacl) a
      where d.defaclnamespace = 'public'::regnamespace and a.grantee <> 0 order by 1;
    select 'execute ' || p.oid::regprocedure || ' ' || r.rolname from pg_proc p
      cross join pg_roles r where p.pronamespace = 'public'::regnamespace
      and r.rolname in ('anon', 'authenticated', 'service_role')
      and has_function_privilege(r.oid, p.oid, 'execute') order by 1;"
}

npx supabase db start
psql "$DATABASE_URL" --no-psqlrc --quiet --set ON_ERROR_STOP=1 --file "$here/test-data.sql"
fingerprint >"$work/before.txt"
bash "$here/dump.sh" "$work/backup.gpg"

if grep -aq "zoe@test.local\|CREATE TABLE" "$work/backup.gpg"; then fail "the backup is readable without the key"; fi
if bash "$here/restore.sh" "$work/backup.gpg" 2>/dev/null; then fail "restore must refuse a database with data"; fi

npx supabase stop --no-backup
bash "$here/empty-db.sh"
if BACKUP_ENCRYPTION_KEY=a-wrong-key-0123456789-0123456789-01 bash "$here/restore.sh" "$work/backup.gpg" 2>/dev/null; then
  fail "restore must refuse a wrong key"
fi
bash "$here/restore.sh" "$work/backup.gpg"
fingerprint >"$work/after.txt"
diff "$work/before.txt" "$work/after.txt" || fail "the restored database is different"
echo "Backup and restore: $(wc -l <"$work/after.txt") facts are the same"
