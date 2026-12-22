// Existing product photos and the contact shadow (migration 20261212090000).
// New uploads are handled at upload time; this covers photos from before.
//
//   node scripts/backfill-image-alpha.mjs            dry run: counts only, writes nothing
//   node scripts/backfill-image-alpha.mjs --apply    writes the changes below
//
// For every product cover photo it:
//   1. marks real cut-outs (see-through pixels): products.image_has_alpha and
//      media_assets.has_alpha, so the shadow can show;
//   2. re-places cut-outs not yet on the shadow base line (square canvas,
//      bottom on 90%, packages/server-media/placeCutout.cjs) as a NEW image,
//      queued in products.pending_image_url: the existing photo review in
//      admin (Approvals) publishes it. Customers keep the current photo until
//      it is approved; nothing is swapped live. A product that already has a
//      photo waiting for review is skipped (counted).
//
// Needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and the R2_* variables in the
// environment (never committed). Safe to re-run: placed photos are recognised.
import { createClient } from '@supabase/supabase-js';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import alpha from '../../packages/server-media/alpha.cjs';
import placement from '../../packages/server-media/placeCutout.cjs';
import policy from '../../packages/server-media/policy.cjs';
import upload from '../../packages/server-media/upload.cjs';
import delivery from '../../packages/server-media/delivery.cjs';

const apply = process.argv.includes('--apply');
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const counts = { products: 0, cutouts: 0, opaque: 0, unreadable: 0, marked: 0, placed: 0, toPlace: 0, waitingReview: 0, failed: 0 };

let storage;
function uploadDependencies() {
  if (!storage) {
    const config = policy.r2Config(process.env);
    const client = new S3Client({ region: 'auto', endpoint: config.endpoint, forcePathStyle: true,
      credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey } });
    storage = { config, db, verifyDelivery: delivery.verifyPublicImage,
      put: async (Key, Body) => { await client.send(new PutObjectCommand({ Bucket: config.bucket, Key, Body, ContentType: 'image/webp', CacheControl: 'public, max-age=31536000, immutable' })); },
      remove: async Key => { await client.send(new DeleteObjectCommand({ Bucket: config.bucket, Key })); },
      resize: (bytes, width) => sharp(bytes).resize({ width, withoutEnlargement: true }).webp({ quality: 75 }).toBuffer(),
      hasAlpha: bytes => alpha.hasTransparency(sharp, bytes) };
  }
  return storage;
}

async function read(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    return response.ok ? Buffer.from(await response.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

for (let from = 0; ; from += 500) {
  const { data, error } = await db.from('products').select('id, store_id, image_url, image_has_alpha, pending_image_url')
    .not('image_url', 'is', null).order('id').range(from, from + 499);
  if (error) throw error;
  for (const row of data) {
    counts.products++;
    const bytes = await read(row.image_url);
    if (!bytes) { counts.unreadable++; continue; }
    const cutout = await alpha.hasTransparency(sharp, bytes);
    counts[cutout ? 'cutouts' : 'opaque']++;

    if (cutout !== row.image_has_alpha) {
      counts.marked++;
      if (apply) {
        const { error: markError } = await db.from('products').update({ image_has_alpha: cutout }).eq('id', row.id);
        if (markError) throw markError;
        await db.from('media_assets').update({ has_alpha: cutout }).eq('public_url', row.image_url);
      }
    }

    if (!cutout || await placement.isPlaced(sharp, bytes)) { if (cutout) counts.placed++; continue; }
    if (row.pending_image_url) { counts.waitingReview++; continue; }
    counts.toPlace++;
    if (!apply) continue;
    try {
      const placed = await placement.placeCutout(sharp, bytes);
      if (!placed) throw new Error('nothing opaque');
      const asset = await upload.uploadPublicImage(uploadDependencies(), { folder: 'products', bytes: placed, scope: row.store_id ?? undefined });
      const { error: queueError } = await db.from('products').update({ pending_image_url: asset.url }).eq('id', row.id).is('pending_image_url', null);
      if (queueError) throw queueError;
    } catch (err) {
      counts.failed++;
      console.error(`product ${row.id}: ${err instanceof Error ? err.message : 'failed'}`);
    }
  }
  if (data.length < 500) break;
}

console.log([
  `${counts.products} products: ${counts.cutouts} cut-outs, ${counts.opaque} opaque, ${counts.unreadable} unreadable.`,
  `image_has_alpha: ${counts.marked} ${apply ? 'updated' : 'would change'}.`,
  `Placement: ${counts.placed} already on the base line, ${counts.toPlace} ${apply ? 're-placed and queued for photo review' : 'would be re-placed and queued for photo review'}, `
    + `${counts.waitingReview} skipped (a photo is already waiting for review)${apply ? `, ${counts.failed} failed` : ''}.`,
  apply ? '' : 'Dry run: nothing written. --apply to write.',
].filter(Boolean).join('\n'));
