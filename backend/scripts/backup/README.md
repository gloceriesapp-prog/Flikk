# Database backup

`.github/workflows/database-backup.yml` runs `backup.sh` every night at 02:30 IST
and keeps the encrypted file for 45 days (GitHub → Actions → Database backup →
a run → Artifacts). On the 1st of the month, and when started by hand, it also
contains the large map table. GitHub emails when a run fails.

Not included: Storage files (pictures and documents), and dashboard settings.

Each file is locked with `public-key.pem`. GitHub can lock a backup but cannot
open one. Opening needs both, and neither is on GitHub:

- the private key file `~/Gloceries-backup-key/private-key.pem` on the founder's Mac
- its passphrase: Keychain Access → "Gloceries database backup"

**Keep a second copy of both, in different places. Without them no backup can be
opened.** Repository secret `BACKUP_DB_PASSWORD` is the database password of
glocr-main (update it when that changes); variable `BACKUP_DB_HOST` its address.

## Open a backup

```sh
export P=$(security find-generic-password -s "Gloceries database backup" -w)
openssl cms -decrypt -binary -inform DER -in gloceries-db.enc -out backup.tgz \
  -inkey ~/Gloceries-backup-key/private-key.pem -passin env:P
tar -xzf backup.tgz
pg_restore --list database.dump                          # what is inside
pg_restore --data-only -t orders -f orders.sql database.dump   # one table as SQL
```

`backup.tgz`, `database.dump` and `vault.sql` hold customer data and keys: delete them when done.

## Lost data

A few rows or one table: extract it as above and re-insert only what is missing.
The whole database: restore into a new empty Supabase project, never over the
live one. Load the definitions, then the rows with triggers paused, then
`vault.sql`; `../glocr-main/copy-database.sh` shows the exact order and clean-up
Supabase needs. Compare, then switch the backend with the
`BACKEND_SUPABASE_SERVICE_ROLE_KEY` secret.
