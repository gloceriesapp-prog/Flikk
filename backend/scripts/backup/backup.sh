#!/usr/bin/env bash
# Writes one encrypted copy of the production database: every row and table
# definition in public, ops, auth and storage, plus the Vault secrets (without
# them the encrypted payout bank accounts cannot be read after a restore).
#   PGHOST PGPORT PGUSER PGPASSWORD PGDATABASE  where to read from (only read)
#   bash backup.sh <output file> [full]
# It is locked with public-key.pem. Whoever runs this (GitHub) can lock a backup
# but not open one: the private key is only with the founder (README.md).
# building_footprints is 51 MB of map data that never changes, and Supabase
# counts every download: its rows are left out unless "full" is given.
set -euo pipefail
umask 077
OUT=${1:?usage: backup.sh <output file> [full]}
LOCK=$(cd "$(dirname "$0")" && pwd)/public-key.pem
export PGOPTIONS='-c default_transaction_read_only=on'
WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT
skip=(--exclude-table-data=public.building_footprints); [[ ${2:-} != full ]] || skip=()

pg_dump -Fc --role postgres -n public -n ops -n auth -n storage ${skip[@]+"${skip[@]}"} -f "$WORK/database.dump"
psql -XAtq -v ON_ERROR_STOP=1 -c "select format('select vault.create_secret(%L, %L, %L);', decrypted_secret, name, coalesce(description, '')) from vault.decrypted_secrets" > "$WORK/vault.sql"

# Read all of it back before locking it.
pg_restore -f "$WORK/all.sql" "$WORK/database.dump"
for table in public.orders public.products public.stores public.users auth.users; do
  rows=$(awk -v t="COPY $table " 'index($0, t) == 1 { on = 1; next } on && $0 == "\\." { exit } on { n++ } END { print n + 0 }' "$WORK/all.sql")
  [[ "$rows" -gt 0 ]] || { echo "$table is empty in the backup"; exit 1; }
  echo "$table: $rows rows"
done
tar -C "$WORK" -czf "$WORK/backup.tgz" database.dump vault.sql
openssl cms -encrypt -binary -aes256 -outform DER -in "$WORK/backup.tgz" -out "$OUT" "$LOCK"
echo "Backup ready: $(du -h "$OUT" | cut -f1)"
