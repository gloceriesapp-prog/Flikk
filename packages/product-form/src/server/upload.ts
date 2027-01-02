// Product and brand photo upload, shared by admin and the catalogue site. The
// calling route checks who is signed in first.

import type { SupabaseClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import { publicFolder, MediaError, r2Config } from '../../../server-media/policy.cjs';
import { hasTransparency } from '../../../server-media/alpha.cjs';
import { frameProductCard } from '../../../server-media/productCardFrame.cjs';
import { cleanEdges } from '../../../server-media/cleanEdges.cjs';
import { generateProductBgColor } from './bgColor';
import { boundedForm, UploadBodyTooLarge } from './boundedForm';
import { fitProductImage, productAreaIsSmall } from './productImage';
import { PRODUCT_ORIGINALS_SCOPE } from './productImageOriginal';
import { publicImageStore } from './publicImages';
import { improvePhoto, type UpscaleStatus } from '../../../server-media/upscaleImage.cjs';

// A cut-out saved with a rim of its old background gets it taken off.
const withCleanEdges = async (image: Buffer) => (await cleanEdges(sharp, image).catch(() => null)) ?? image;

async function productWebp(input: Buffer): Promise<Buffer> {
  const meta = await sharp(input, { limitInputPixels: 20_000_000, animated: false }).metadata();
  // A confirmed 4:5 crop is already framed. Never trim, enlarge or crop it again.
  if (meta.width === 1000 && meta.height === 1250 && (!meta.orientation || meta.orientation === 1)) {
    return withCleanEdges(await sharp(input, { limitInputPixels: 20_000_000, animated: false }).timeout({ seconds: 8 })
      .webp({ quality: 92, alphaQuality: 100 }).toBuffer());
  }
  if (await hasTransparency(sharp, input)) {
    const placed = await frameProductCard(sharp, input).catch(() => null);
    if (placed) return withCleanEdges(placed);
  }
  return fitProductImage(input);
}
const MAX_BYTES = 5 * 1024 * 1024; // 5MB — generous for a product/store photo, small enough to stay fast
// Untouched product uploads live beside the fitted photos under a fixed scope
// (products/<scope>/...), for the cut-out pipeline (workers/image-cutout).
const SMALL_PHOTO_WARNING = 'This photo is small and may look blurry, use a bigger one.';

let activeUploads = 0;
export async function handleUpload(request: Request, db: SupabaseClient, storePublicImage: ReturnType<typeof publicImageStore>, allowedFolders?: string[]): Promise<Response> {
  if (activeUploads >= 2) return Response.json({error:'Image processing is busy. Retry shortly.'},{status:503,headers:{'Retry-After':'2'}});
  activeUploads++;
  try {
    const formData = await boundedForm(request, 6 * 1024 * 1024);
    const file = formData.get('file');
    const requestedBucket = formData.get('bucket');
    if (!(file instanceof File)) {
      return Response.json({ error: 'No file provided.' }, { status: 400 });
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      return Response.json({ error: 'Choose a JPG, PNG or WebP image.' }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return Response.json({ error: 'Image must be under 5MB.' }, { status: 400 });
    }
    const folder = publicFolder(typeof requestedBucket === 'string' ? requestedBucket : 'products');
    if (allowedFolders && !allowedFolders.includes(folder)) return Response.json({ error: 'You cannot upload that here.' }, { status: 403 });
    r2Config(process.env);
    // Content artwork retains more detail than thumbnail photographs.
    const maxDimension = ['appsui', 'banners', 'festivals', 'illustrations'].includes(folder) ? 2048 : 800;
    const input = Buffer.from(await file.arrayBuffer());
    // Confirmed 1000×1250 crops retain their composition. Transparent originals
    // use centred 4:5 placement; older unprepared photos keep the legacy fitter.
    // Optional "Improve quality", product photos only. The stored original stays as sent.
    let working: Buffer = input;
    let upscale: UpscaleStatus | undefined;
    if (folder === 'products' && formData.get('upscale') === 'true') ({ bytes: working, upscale } = await improvePhoto(sharp, input));
    const webpBuffer = folder === 'products' ? await productWebp(working) : await sharp(input, { limitInputPixels: 20_000_000, animated: false, failOn: 'warning' })
      .timeout({seconds:8})
      .rotate()
      .resize(maxDimension, maxDimension, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
    const asset = await storePublicImage({ folder, bytes: webpBuffer });
    const bgColor = folder === 'products' ? await generateProductBgColor(webpBuffer) : null;
    if (folder !== 'products') return Response.json({ ...asset, bgColor });
    // The original, full detail and never cropped, for the cut-out worker. The
    // product goes live on the fitted photo now; a job is queued when it is saved.
    const original = await storeOriginal(storePublicImage, input).catch(() => null);
    if (original) await db.from('media_assets').update({ source_url: original }).eq('id', asset.assetId);
    const warning = (await productAreaIsSmall(input).catch(() => false)) ? SMALL_PHOTO_WARNING : null;
    return Response.json({ ...asset, bgColor, warning, originalUrl: original, ...(upscale ? { upscaled: upscale === 'applied', upscale } : {}) });
  } catch (err) {
    if (err instanceof MediaError) return Response.json({ error: err.message, code: err.code }, { status: err.status });
    if (err instanceof UploadBodyTooLarge) return Response.json({error:'Upload must be under 6MB.'},{status:413});
    return Response.json({ error: 'The image could not be uploaded. Try another photo.' }, { status: 400 });
  } finally {
    activeUploads--;
  }
}

// WebP is the only stored format; quality 95 keeps the detail the cut-out
// needs. Only an oversized photo is scaled down, to stay under 5MB.
async function storeOriginal(storePublicImage: ReturnType<typeof publicImageStore>, input: Buffer): Promise<string> {
  const bytes = await sharp(input, { limitInputPixels: 20_000_000, animated: false, failOn: 'warning' })
    .timeout({ seconds: 8 }).rotate()
    .resize(2400, 2400, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 95 }).toBuffer();
  const { url } = await storePublicImage({ folder: 'products', scope: PRODUCT_ORIGINALS_SCOPE, bytes });
  return url;
}
