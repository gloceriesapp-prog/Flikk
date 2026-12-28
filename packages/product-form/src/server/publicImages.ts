import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import type { SupabaseClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import { verifyPublicImage } from '../../../server-media/delivery.cjs';
import { r2Config } from '../../../server-media/policy.cjs';
import { uploadPublicImage } from '../../../server-media/upload.cjs';
import { hasTransparency } from '../../../server-media/alpha.cjs';

let client: S3Client | undefined;
export function publicImageStore(db: SupabaseClient) {
  return (input: Parameters<typeof uploadPublicImage>[1]) => {
    const config = r2Config(process.env);
    client ??= new S3Client({ region: 'auto', endpoint: config.endpoint, forcePathStyle: true,
      credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey }, maxAttempts: 2,
      requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
      requestHandler: { connectionTimeout: 3000, requestTimeout: 15000 } });
    const transport = client;
    return uploadPublicImage({ config, db, verifyDelivery: verifyPublicImage,
      put: async (Key, Body) => { await transport.send(new PutObjectCommand({ Bucket: config.bucket, Key, Body, ContentType: 'image/webp', CacheControl: 'public, max-age=31536000, immutable' })); },
      remove: async Key => { await transport.send(new DeleteObjectCommand({ Bucket: config.bucket, Key })); },
      // Smaller copies for tiles; the input is already a normalized WebP.
      resize: (bytes, width) => sharp(bytes).resize({ width, withoutEnlargement: true }).webp({ quality: 75 }).toBuffer(),
      hasAlpha: bytes => hasTransparency(sharp, bytes),
    }, input);
  };
}
