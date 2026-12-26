# Restore drill

A backup that has never been opened is not proven. Run this once a quarter and
note the date and result at the bottom. It contains customer data: do it on the
founder's Mac only, and delete the opened files afterwards.

Backups: the encrypted files in `~/Gloceries-backups` (and, once the nightly
workflow is merged, GitHub → Actions → Database backup → Artifacts). Opening
them needs the private key file and its passphrase from the Keychain. Storage
files (pictures, documents) are not in them.

1. Decrypt and unpack, in an empty folder:

   ```sh
   export P=$(security find-generic-password -s "Gloceries database backup" -w)
   openssl cms -decrypt -binary -inform DER -in <backup>.enc -out backup.tgz \
     -inkey ~/Gloceries-backup-key/private-key.pem -passin env:P
   tar -xzf backup.tgz
   ```

2. Check the dump reads end to end: `pg_restore -f all.sql database.dump`.
3. Check the key tables have rows:
   `grep -c . all.sql` and look for the `COPY public.orders`, `public.users`,
   `public.stores`, `public.products` and `auth.users` blocks.
4. Full rehearsal (the part that matters): create a new empty Supabase project,
   load the definitions, then the rows with triggers paused, then `vault.sql`
   (`backend/scripts/glocr-main/copy-database.sh` shows the order). Compare row
   counts with production, then delete the project. Never restore over the live
   database.
5. `rm -f backup.tgz database.dump vault.sql all.sql`; `unset P`.

## Log

| Date | Backup file | Result | By |
|---|---|---|---|
| | | not yet rehearsed | |
