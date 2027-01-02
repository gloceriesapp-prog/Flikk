@AGENTS.md

Stores use UUIDs internally and a permanent short `storeCode` for identification, e.g. `AD-4827`. `/stores` shows the code and searches it case-insensitively. Apply backend migrations through `20261229130000_mix_store_identification_codes.sql` before deploying the updated store selector; a human applies production migrations.
