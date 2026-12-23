// Rewrites gloceries-mumbai picture links saved in glocr-main's home content.
// Run by copy-files.sh after the files exist in glocr-main. On 2026-12-23 the
// only live columns holding such links were these two (3 rows); history rows
// keep what they recorded.
import { createRequire } from 'node:module';
const { createClient } = createRequire(new URL('../../package.json', import.meta.url))('@supabase/supabase-js');
const OLD = 'cdnfpaolzkpqetmmpyzh.supabase.co';
const NEW = 'xzaldrqsrvwmxntgrvgc.supabase.co';
if (new URL(process.env.NEW_SUPABASE_URL).hostname !== NEW) throw new Error('Not glocr-main; nothing changed.');
const db = createClient(process.env.NEW_SUPABASE_URL, process.env.NEW_SERVICE_KEY, { auth: { persistSession: false } });

for (const [table, key, column] of [['home_content', 'tab_key', 'content'], ['home_tab_tiles', 'id', 'image_url']]) {
  const { data, error } = await db.from(table).select(`${key},${column}`);
  if (error) throw new Error(`${table}: ${error.message}`);
  let fixed = 0;
  for (const row of data) {
    const before = JSON.stringify(row[column]);
    if (!before?.includes(OLD)) continue;
    const { error: failed } = await db.from(table).update({ [column]: JSON.parse(before.replaceAll(OLD, NEW)) }).eq(key, row[key]);
    if (failed) throw new Error(`${table} ${row[key]}: ${failed.message}`);
    fixed += 1;
  }
  console.log(`${table}: ${fixed} link rows updated`);
}
