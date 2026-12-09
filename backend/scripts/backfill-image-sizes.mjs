// Gives existing product and store photos the 160px/400px copies that new
// uploads get (packages/server-media/upload.cjs), then points the rows at the
// sized "-r" name. Originals are kept, so a row not yet updated still works.
//
//   node scripts/backfill-image-sizes.mjs            dry run: lists what would change
//   node scripts/backfill-image-sizes.mjs --apply    writes R2 objects and updates rows
//
// Needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and the R2_* variables in the
// environment (never committed). Safe to re-run: sized URLs are skipped.
import { createClient } from '@supabase/supabase-js';
import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import policy from '../../packages/server-media/policy.cjs';

const apply = process.argv.includes('--apply');
const config = policy.r2Config(process.env);
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const r2 = new S3Client({ region: 'auto', endpoint: config.endpoint, forcePathStyle: true,
  credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey } });
const prefix = `${config.publicBaseUrl}/`;
// Only our own single-size product/store uploads; anything else is left alone.
const eligible = url => typeof url === 'string' && url.startsWith(prefix) && /^(products|stores)\/.+(?<!-r)\.webp$/.test(url.slice(prefix.length));

const put = (Key, Body) => r2.send(new PutObjectCommand({ Bucket: config.bucket, Key, Body,
  ContentType: 'image/webp', CacheControl: 'public, max-age=31536000, immutable' }));

const done = new Map();
async function sizedUrl(url) {
  if (!eligible(url)) return url;
  if (done.has(url)) return done.get(url);
  const key = url.slice(prefix.length);
  const sizedKey = key.replace(/\.webp$/, '-r.webp');
  if (apply) {
    const object = await r2.send(new GetObjectCommand({ Bucket: config.bucket, Key: key }));
    const bytes = Buffer.from(await object.Body.transformToByteArray());
    for (const width of [160, 400]) {
      await put(sizedKey.replace(/\.webp$/, `.w${width}.webp`),
        await sharp(bytes).resize({ width, withoutEnlargement: true }).webp({ quality: 75 }).toBuffer());
    }
    await put(sizedKey, bytes); // the original last: its copies already exist
  }
  done.set(url, prefix + sizedKey);
  return prefix + sizedKey;
}

const TABLES = {
  products: ['image_url', 'premium_image_url', 'extra_image_urls'],
  product_options: ['image_url', 'extra_image_urls'],
  stores: ['photo_url'],
};
let rows = 0;
for (const [table, columns] of Object.entries(TABLES)) {
  for (let from = 0; ; from += 500) {
    const { data, error } = await db.from(table).select(['id', ...columns].join(',')).order('id').range(from, from + 499);
    if (error) throw error;
    for (const row of data) {
      const patch = {};
      for (const column of columns) {
        const value = row[column];
        const next = Array.isArray(value) ? await Promise.all(value.map(sizedUrl)) : await sizedUrl(value);
        if (JSON.stringify(next) !== JSON.stringify(value)) patch[column] = next;
      }
      if (!Object.keys(patch).length) continue;
      rows++;
      console.log(`${apply ? 'update' : 'would update'} ${table} ${row.id}: ${Object.keys(patch).join(', ')}`);
      if (apply) {
        const { error: updateError } = await db.from(table).update(patch).eq('id', row.id);
        if (updateError) throw updateError;
      }
    }
    if (data.length < 500) break;
  }
}
console.log(`${rows} rows, ${done.size} photos ${apply ? 'resized' : 'to resize'}${apply ? '' : ' (dry run; --apply to write)'}`);
