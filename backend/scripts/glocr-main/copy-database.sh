#!/usr/bin/env bash
# Copies the production database from gloceries-mumbai (cdnfpaolzkpqetmmpyzh)
# into the empty glocr-main project (xzaldrqsrvwmxntgrvgc): schema, every row,
# login users, storage buckets and policies, privileges, and the Vault key that
# encrypts payout bank accounts. Then compares both databases.
#
#   bash backend/scripts/glocr-main/copy-database.sh
#
# It asks for the two database passwords (hidden, never saved). Docker is not
# needed; it uses pg_dump 17 (brew install postgresql@17).
#
# gloceries-mumbai is only read. The restore is one transaction: if anything
# fails, glocr-main stays empty and the script can be run again.
#
# NOT copied: the storage files themselves (blocked while the old project is
# restricted), so their storage.objects rows are left out too; and dashboard
# settings (Auth providers, Send SMS hook, API keys).
set -euo pipefail
umask 077

OLD_REF=cdnfpaolzkpqetmmpyzh
NEW_REF=xzaldrqsrvwmxntgrvgc
HERE="$(cd "$(dirname "$0")" && pwd)"
SHARED="$HERE/../mumbai"   # verify.sql and privileges.sql from the last move
PG="${PG_BIN:-/opt/homebrew/opt/postgresql@17/bin}"
HOSTS="${POOLER_HOSTS:-aws-1-ap-south-1.pooler.supabase.com aws-0-ap-south-1.pooler.supabase.com}"
export PGSSLMODE="${PGSSLMODE:-require}" PGCONNECT_TIMEOUT=15 PGCLIENTENCODING=UTF8

[ -x "$PG/pg_dump" ] && [ -x "$PG/psql" ] || { echo "pg_dump 17 not found in $PG (brew install postgresql@17)."; exit 1; }

echo "FROM (only read):  gloceries-mumbai  https://$OLD_REF.supabase.co"
echo "TO   (written):    glocr-main        https://$NEW_REF.supabase.co"
echo
[ -n "${OLD_DB_PASSWORD:-}" ] || { read -rsp "Database password of gloceries-mumbai (hidden): " OLD_DB_PASSWORD; echo; }
[ -n "${NEW_DB_PASSWORD:-}" ] || { read -rsp "Database password of glocr-main (hidden): " NEW_DB_PASSWORD; echo; }

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT   # holds personal data and the Vault key: never kept

# Session pooler (port 5432). The project is chosen by the user name, so each
# connection can only ever reach the project named by its ref.
find_host() { # ref password label
  local h
  for h in $HOSTS; do
    if PGPASSWORD="$2" "$PG/psql" "host=${h%%:*} port=$(port_of "$h") user=postgres.$1 dbname=postgres" -XAtqc 'select 1' >/dev/null 2>"$WORK/err"; then
      echo "$h"; return 0
    fi
    # Only a "no such project here" answer is worth trying on the other host;
    # repeating a wrong password could get this computer blocked.
    grep -qiE 'not found|does not exist|could not translate' "$WORK/err" || break
  done
  echo "Cannot connect to $3:" >&2; cat "$WORK/err" >&2
  return 1
}
port_of() { case "$1" in *:*) echo "${1##*:}" ;; *) echo 5432 ;; esac; }
OLD_HOST=$(find_host "$OLD_REF" "$OLD_DB_PASSWORD" gloceries-mumbai)
NEW_HOST=$(find_host "$NEW_REF" "$NEW_DB_PASSWORD" glocr-main)
old_env() { PGPASSWORD="$OLD_DB_PASSWORD" PGHOST="${OLD_HOST%%:*}" PGPORT="$(port_of "$OLD_HOST")" PGUSER="postgres.$OLD_REF" PGDATABASE=postgres "$@"; }
new_env() { PGPASSWORD="$NEW_DB_PASSWORD" PGHOST="${NEW_HOST%%:*}" PGPORT="$(port_of "$NEW_HOST")" PGUSER="postgres.$NEW_REF" PGDATABASE=postgres "$@"; }
old() { old_env "$PG/psql" -XAtq -v ON_ERROR_STOP=1 -c 'set default_transaction_read_only = on' "$@"; }
new() { new_env "$PG/psql" -XAtq -v ON_ERROR_STOP=1 "$@"; }

echo "== 1/5 Checking glocr-main is empty"
existing=$(new -c "
  select (select count(*) from pg_class where relnamespace::regnamespace::text in ('public','ops') and relkind in ('r','p','v','m'))
       + (select count(*) from auth.users) + (select count(*) from storage.buckets) + (select count(*) from vault.secrets)")
if [ "$existing" != 0 ]; then
  echo "glocr-main already has $existing tables, users, buckets or secrets. Stopped; nothing was changed."
  exit 1
fi
role_sql="select rolname from pg_roles where rolname !~ '^pg_' and rolname !~ '^postgres[.]'"
missing=$(LC_ALL=C comm -23 <(old -c "$role_sql" | LC_ALL=C sort) <(new -c "$role_sql" | LC_ALL=C sort))
# Supabase's own roles come and go between releases; ours would own or be
# granted something in public/ops.
for r in $missing; do
  used=$(old -c "select count(*) from pg_shdepend d join pg_roles r on r.oid = d.refobjid
                 where r.rolname = '$r' and d.dbid = (select oid from pg_database where datname = current_database())
                   and (d.classid = 'pg_class'::regclass and (select relnamespace::regnamespace::text from pg_class where oid = d.objid) in ('public','ops')
                     or d.classid = 'pg_proc'::regclass and (select pronamespace::regnamespace::text from pg_proc where oid = d.objid) in ('public','ops'))")
  [ "$used" = 0 ] || { echo "Role $r is used by our tables but missing in glocr-main. Stopped; nothing was changed."; exit 1; }
done

echo "== 2/5 Reading gloceries-mumbai"
# The same pg_dump calls and clean-up the Supabase CLI makes (supabase db dump
# --dry-run prints them), without its Docker container.
# pg_dump warns about tables that point at each other; triggers and key checks
# are paused while rows load, so show its messages only if it fails.
dump() { old_env "$PG/pg_dump" --quote-all-identifier --role postgres "$@" 2>"$WORK/err" || { cat "$WORK/err" >&2; return 1; }; }
INTERNAL='information_schema|pg_*|_analytics|_realtime|_supavisor|auth|extensions|pgbouncer|realtime|storage|supabase_functions|supabase_migrations|cron|dbdev|graphql|graphql_public|net|pgmq|pgsodium|pgsodium_masks|pgtle|repack|tiger|tiger_data|timescaledb_*|_timescaledb_*|topology|vault'
dump --schema-only --exclude-schema "$INTERNAL" > "$WORK/schema.raw"
sed -E \
  -e 's/^\\(un)?restrict .*$/-- &/' \
  -e 's/^CREATE SCHEMA "/CREATE SCHEMA IF NOT EXISTS "/' \
  -e 's/^CREATE FUNCTION "/CREATE OR REPLACE FUNCTION "/' \
  -e 's/^CREATE PUBLICATION "supabase_realtime/-- &/' \
  -e 's/^(CREATE EVENT TRIGGER |         WHEN TAG IN |   EXECUTE FUNCTION |ALTER EVENT TRIGGER )/-- &/' \
  -e 's/^ALTER PUBLICATION "supabase_realtime(_[^"]*)?" OWNER/-- &/' \
  -e 's/^ALTER PUBLICATION "supabase_realtime_/-- &/' \
  -e 's/^ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_admin"/-- &/' \
  -e "s/^(GRANT|REVOKE) (.+) ON (.+) \"($INTERNAL)\"/-- &/" \
  -e 's/^COMMENT ON EXTENSION (.+)/-- &/' \
  "$WORK/schema.raw" > "$WORK/schema.sql"

dump --data-only \
  --exclude-schema 'information_schema|pg_*|graphql|graphql_public|vault|extensions|pgbouncer|realtime|supabase_migrations' \
  --exclude-table auth.schema_migrations --exclude-table storage.migrations --exclude-table storage.objects \
  > "$WORK/data.raw"
# Leave out empty COPY blocks: some are Supabase tables our role may not write.
awk 'held != "" { if ($0 == "\\.") { held = ""; next } print held; held = ""; incopy = 1 }
     incopy { print; if ($0 == "\\.") incopy = 0; next }
     /^\\(un)?restrict / { next }
     /^COPY .* FROM stdin;$/ { held = $0; next }
     { print }' "$WORK/data.raw" > "$WORK/data.sql"

# pg_dump above skips the storage schema, so rebuild our storage policies.
old -c "
  select format('CREATE POLICY %I ON %I.%I AS %s FOR %s TO %s%s%s;',
    policyname, schemaname, tablename, permissive, cmd,
    (select string_agg(case when r = 'public' then 'PUBLIC' else quote_ident(r) end, ',') from unnest(roles) r),
    coalesce(' USING (' || qual || ')', ''), coalesce(' WITH CHECK (' || with_check || ')', ''))
  from pg_policies where schemaname = 'storage' order by policyname" > "$WORK/storage-policies.sql"
old -f "$SHARED/privileges.sql" > "$WORK/grants.sql"
# Vault encrypts with a per-project root key, so re-create the secret.
old -c "select format('select vault.create_secret(%L, %L, %L);', decrypted_secret, name, coalesce(description, ''))
        from vault.decrypted_secrets" > "$WORK/vault.sql"

echo "== 3/5 Writing glocr-main (one transaction)"
new_env "$PG/psql" -Xq -o /dev/null -v ON_ERROR_STOP=1 -v VERBOSITY=terse --single-transaction \
  -f "$WORK/schema.sql" \
  -c 'SET session_replication_role = replica' \
  -f "$WORK/data.sql" \
  -c 'RESET ALL' \
  -f "$WORK/storage-policies.sql" \
  -f "$WORK/grants.sql" \
  -f "$WORK/vault.sql"
new -c "notify pgrst, 'reload schema'"

echo "== 4/5 Comparing every table, rule, function and trigger"
# verify.sql hides project refs inside values; teach it the new one.
sed "s/bjlknohjdnemxwwoxcsv/$NEW_REF/g" "$SHARED/verify.sql" > "$WORK/verify.sql"
for side in old new; do
  { "$side" -f "$WORK/verify.sql" | grep -vE '^(storage\.objects\||bucket:)'; "$side" -f "$HERE/structure.sql"; } | LC_ALL=C sort > "$WORK/$side.txt"
done
if ! diff "$WORK/old.txt" "$WORK/new.txt"; then
  echo
  echo "NOT the same. Lines above differ ('<' = gloceries-mumbai, '>' = glocr-main)."
  echo "The copy is in glocr-main but do not use it yet."
  exit 1
fi

echo "== 5/5 Result"
new -F ': ' -c "
  select 'stores', count(*) from public.stores union all
  select 'products', count(*) from public.products union all
  select 'categories', count(*) from public.categories union all
  select 'orders', count(*) from public.orders union all
  select 'users', count(*) from public.users union all
  select 'login users', count(*) from auth.users"
echo "Files still to copy: $(old -c 'select count(*) from storage.objects')"
echo
echo "COPY VERIFIED: $(grep -cE '^(public|ops)\.' "$WORK/new.txt") tables identical, plus login users, rules, functions and privileges."
echo "The apps still use gloceries-mumbai. Nothing was switched."
