// Product photo upload: normalise to WebP and store in the same public R2
// bucket admin uses (packages/server-media keeps the media_assets record).
// The full-detail original is stored too (media_assets.source_url), so admin's
// background-removal / cut-out tools have the best source to work from.
import 'server-only';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { r2Config } from '../../../../packages/server-media/policy.cjs';
import { uploadPublicImage } from '../../../../packages/server-media/upload.cjs';
import { verifyPublicImage } from '../../../../packages/server-media/delivery.cjs';
import { hasTransparency } from '../../../../packages/server-media/alpha.cjs';
import { db } from './supabase';

// Same fixed scope admin's /api/upload stores originals under.
const ORIGINALS_SCOPE = '0f1a2b3c-0000-4000-8000-0000000a11c0';

let client: S3Client | undefined;
function store(input: Parameters<typeof uploadPublicImage>[1]) {
  const config = r2Config(process.env);
  client ??= new S3Client({ region: 'auto', endpoint: config.endpoint, forcePathStyle: true,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey }, maxAttempts: 2,
    requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED' });
  const s3 = client;
  return uploadPublicImage({ config, db, verifyDelivery: verifyPublicImage,
    put: async (Key, Body) => { await s3.send(new PutObjectCommand({ Bucket: config.bucket, Key, Body, ContentType: 'image/webp', CacheControl: 'public, max-age=31536000, immutable' })); },
    remove: async (Key) => { await s3.send(new DeleteObjectCommand({ Bucket: config.bucket, Key })); },
    // The 160 and 400 px copies tiles use.
    resize: (bytes, width) => sharp(bytes).resize({ width, withoutEnlargement: true }).webp({ quality: 75 }).toBuffer(),
    hasAlpha: (bytes) => hasTransparency(sharp, bytes),
  }, input);
}

const open = (input: Buffer) => sharp(input, { limitInputPixels: 30_000_000, animated: false }).timeout({ seconds: 10 }).rotate();

// The app's product tile is 10:13 (800x1040). The photo is shown whole on a
// white card; admin can swap it for a cut-out later.
export async function storeProductPhoto(input: Buffer): Promise<string> {
  const card = await open(input)
    .resize(800, 1040, { fit: 'contain', background: '#ffffff' })
    .flatten({ background: '#ffffff' })
    .webp({ quality: 88 }).toBuffer();
  // The same photo sent again (a re-run upload) is not stored twice.
  const { data: same } = await db.from('media_assets').select('public_url').eq('sha256', createHash('sha256').update(card).digest('hex'))
    .eq('status', 'ready').eq('purpose', 'products').like('object_key', 'products/%-r.webp').limit(1);
  if (same?.length) return same[0].public_url as string;
  const asset = await store({ folder: 'products', bytes: card });
  const original = await open(input).resize(2400, 2400, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 95 }).toBuffer()
    .then((bytes) => store({ folder: 'products', scope: ORIGINALS_SCOPE, bytes }))
    .catch(() => null);
  if (original) await db.from('media_assets').update({ source_url: original.url }).eq('id', asset.assetId);
  return asset.url;
}

// Only photos from our own products folder can be attached to a product.
export function isOwnProductPhoto(url: string): boolean {
  const base = process.env.R2_PUBLIC_BASE_URL;
  if (!base || typeof url !== 'string' || url.length > 2048) return false;
  const prefix = `${base.replace(/\/+$/, '')}/products/`;
  return url.startsWith(prefix) && /^[A-Za-z0-9/_.-]+\.webp$/.test(url.slice(prefix.length)) && !url.includes('..');
}
