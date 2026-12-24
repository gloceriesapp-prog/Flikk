import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(root + 'apps/admin/package.json');
export async function runtimeDatabase() {
  let url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  let key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    // User-approved runtime-only credentials. Never log config, credentials,
    // headers, complete client errors or environment-file contents.
    for (const path of ['apps/admin/.env.local', 'apps/admin/.env', 'backend/.env']) {
      let source;
      try { source = await readFile(root + path, 'utf8'); } catch { continue; }
      const parsed = Object.fromEntries(source.split(/\r?\n/).flatMap(line => {
        const match = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
        if (!match) return [];
        let value = match[2];
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
        return [[match[1], value]];
      }));
      const candidate = parsed.NEXT_PUBLIC_SUPABASE_URL ?? parsed.SUPABASE_URL;
      if (candidate && parsed.SUPABASE_SERVICE_ROLE_KEY) { url = candidate; key = parsed.SUPABASE_SERVICE_ROLE_KEY; break; }
    }
  }
  if (!url || !key || new URL(url).hostname !== 'xzaldrqsrvwmxntgrvgc.supabase.co') throw new Error('Mumbai project verification failed; nothing changed.');
  const { createClient } = require('@supabase/supabase-js');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
export function checked(result, label) {
  if (result.error) throw new Error(`${label} failed (${result.error.code ?? 'database error'}).`);
  return result.data;
}
