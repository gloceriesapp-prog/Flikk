// Stops a deploy when the target database is missing a migration this release
// ships. Read-only: it calls missing_migrations() (migration 20261227092000),
// which compares these file names with ops.applied_migrations.
//   SUPABASE_URL=... SUPABASE_KEY=<service role> node scripts/check-applied-migrations.mjs
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export async function missingMigrations({ url, key, files, fetch = globalThis.fetch }) {
  if (!url || !key || !files.length) throw new Error('SUPABASE_URL, SUPABASE_KEY and a manifest are required.');
  const response = await fetch(`${url}/rest/v1/rpc/missing_migrations`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_files: files }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    throw new Error(`Could not ask the database (HTTP ${response.status}). Has migration 20261227092000_missing_migrations.sql been applied?`);
  }
  const missing = await response.json();
  if (!Array.isArray(missing)) throw new Error('Unexpected answer from missing_migrations().');
  return missing;
}

async function main() {
  const { migrations } = JSON.parse(await readFile(new URL('../migrations/manifest.json', import.meta.url), 'utf8'));
  const missing = await missingMigrations({ url: process.env.SUPABASE_URL, key: process.env.SUPABASE_KEY, files: migrations.map((m) => m.file) });
  if (missing.length) {
    console.error(`Not applied to this database (apply them first, then deploy again):\n  ${missing.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`All ${migrations.length} migrations are applied.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => { console.error(error.message); process.exit(1); });
}
