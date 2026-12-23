# Database backup

`.github/workflows/database-backup.yml` runs `backup.sh` every night at 02:30 IST
and keeps the encrypted file for 45 days (GitHub → Actions → Database backup →
a run → Artifacts). On the 1st of the month, and when started by hand, it also
contains the large map table. GitHub emails when a run fails.

Not included: Storage files (pictures and documents), and dashboard settings.

Repository secrets `BACKUP_DB_PASSWORD` (database password of glocr-main) and
`BACKUP_PASSPHRASE`; variable `BACKUP_DB_HOST`. The passphrase is also in the
founder's Mac: Keychain Access → "Gloceries database backup". **Without it the
backups cannot be opened.** Changing the database password? Update the secret.

## Open a backup

```sh
export BACKUP_PASSPHRASE=$(security find-generic-password -s "Gloceries database backup" -w)
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass env:BACKUP_PASSPHRASE \
  -in gloceries-db.enc | tar -xzf -
pg_restore --list database.dump                          # what is inside
pg_restore --data-only -t orders -f orders.sql database.dump   # one table as SQL
```

`database.dump` and `vault.sql` hold customer data and keys: delete them when done.

## Lost data

A few rows or one table: extract it as above and re-insert only what is missing.
The whole database: restore into a new empty Supabase project, never over the
live one. Load the definitions, then the rows with triggers paused, then
`vault.sql`; `../glocr-main/copy-database.sh` shows the exact order and clean-up
Supabase needs. Compare, then switch the backend with the
`BACKEND_SUPABASE_SERVICE_ROLE_KEY` secret.
