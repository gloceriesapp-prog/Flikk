// Marks existing product photos that are real cut-outs, so they get the
// contact shadow (migration 20261212090000). New uploads are detected at
// upload time; this only covers photos uploaded before that.
//
//   node scripts/backfill-image-alpha.mjs           dry run: prints counts only
//   node scripts/backfill-image-alpha.mjs --apply   sets products.image_has_alpha
//                                                   and media_assets.has_alpha
//
// Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment (never
// committed). Reads the public image URLs; writes nothing to storage. Safe to
// re-run.
import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import alpha from '../../packages/server-media/alpha.cjs';

const apply = process.argv.includes('--apply');
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const counts = { products: 0, cutouts: 0, opaque: 0, unreadable: 0, changed: 0 };

async function isCutout(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) return null;
    return alpha.hasTransparency(sharp, Buffer.from(await response.arrayBuffer()));
  } catch {
    return null;
  }
}

for (let from = 0; ; from += 500) {
  const { data, error } = await db.from('products').select('id, image_url, image_has_alpha')
    .not('image_url', 'is', null).order('id').range(from, from + 499);
  if (error) throw error;
  for (const row of data) {
    counts.products++;
    const cutout = await isCutout(row.image_url);
    if (cutout === null) { counts.unreadable++; continue; }
    counts[cutout ? 'cutouts' : 'opaque']++;
    if (cutout === row.image_has_alpha) continue;
    counts.changed++;
    if (!apply) continue;
    const { error: productError } = await db.from('products').update({ image_has_alpha: cutout }).eq('id', row.id);
    if (productError) throw productError;
    await db.from('media_assets').update({ has_alpha: cutout }).eq('public_url', row.image_url);
  }
  if (data.length < 500) break;
}
console.log(`${counts.products} products: ${counts.cutouts} cut-outs, ${counts.opaque} opaque, ${counts.unreadable} unreadable; `
  + `${counts.changed} ${apply ? 'updated' : 'would change (dry run; --apply to write)'}`);
