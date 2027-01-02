import sharp from 'sharp';
import { cleanEdges } from '../../../packages/server-media/cleanEdges.cjs';
import { hasTransparency } from '../../../packages/server-media/alpha.cjs';
import { placeCutout } from '../../../packages/server-media/placeCutout.cjs';
import { improvePhoto, type UpscaleStatus } from '../../../packages/server-media/upscaleImage.cjs';
import { AppError } from '../lib/errors.js';
const MAX_BYTES = 4 * 1024 * 1024;
const MAX_PIXELS = 20_000_000;
const MAX_UPSCALED_BYTES = 16 * 1024 * 1024;
let processing = 0;

export function decodeImage(base64: unknown): Buffer {
  if (typeof base64 !== 'string' || !base64.length || base64.length > Math.ceil(MAX_BYTES / 3) * 4)
    throw new AppError(413, 'IMAGE_TOO_LARGE', 'Choose an image smaller than 4 MB.');
  if (base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64))
    throw new AppError(400, 'INVALID_IMAGE', 'Choose a valid image.');
  const decoded = Buffer.from(base64, 'base64');
  if (!decoded.length || decoded.length > MAX_BYTES || decoded.toString('base64') !== base64)
    throw new AppError(400, 'INVALID_IMAGE', 'Choose a valid image.');
  return decoded;
}
// maxBytes is raised only for a photo this server upscaled itself.
export async function normalizeImage(input: Buffer, format: 'webp' | 'jpeg', maxBytes = MAX_BYTES): Promise<Buffer> {
  if (!input.length || input.length > maxBytes) throw new AppError(413, 'IMAGE_TOO_LARGE', 'Choose an image smaller than 4 MB.');
  if (processing >= 2) throw new AppError(503, 'IMAGE_PROCESSING_BUSY', 'Please retry the image upload shortly.');
  processing++;
  try {
    const image = sharp(input, { limitInputPixels: MAX_PIXELS, animated: false, failOn: 'warning' }).timeout({ seconds: 8 });
    const metadata = await image.metadata();
    if (!['jpeg', 'png', 'webp', 'heif'].includes(metadata.format ?? '') || (metadata.pages ?? 1) > 1)
      throw new AppError(400, 'INVALID_IMAGE', 'Choose a JPG, PNG or WebP photo.');
    // Photos fit the app's 800x1040 product tile (admin's frame); documents keep 1600px.
    image.rotate().resize(format === 'jpeg' ? 1600 : 800, format === 'jpeg' ? 1600 : 1040, { fit: 'inside', withoutEnlargement: true });
    // Re-encoding strips metadata; documents stay private and retain legibility.
    return await (format === 'webp' ? image.webp({ quality: 80 }) : image.jpeg({ quality: 85 })).toBuffer();
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(400, 'INVALID_IMAGE', 'The image could not be processed. Choose another photo.');
  } finally { processing--; }
}
export const toWebp = (input: Buffer, maxBytes?: number) => normalizeImage(input, 'webp', maxBytes);

// Product photos: a cut-out (real see-through pixels, e.g. from Canva or
// Photoroom) is re-placed to stand on the app's shadow base line
// (packages/server-media/placeCutout.cjs); anything else is the plain WebP.
export async function toProductWebp(input: Buffer, maxBytes?: number): Promise<Buffer> {
  const webp = await toWebp(input, maxBytes); // validation, size limits, alpha kept
  if (!(await hasTransparency(sharp, webp))) return webp;
  const placed = (await placeCutout(sharp, input).catch(() => null)) ?? webp;
  return (await cleanEdges(sharp, placed).catch(() => null)) ?? placed;
}

// Product photo with the optional "Improve quality" step (small photos only,
// UPSCALE_URL set). Off by default: then it is exactly toProductWebp.
export async function toImprovedProductWebp(input: Buffer, upscale: boolean): Promise<{ bytes: Buffer; upscale?: UpscaleStatus }> {
  if (!upscale) return { bytes: await toProductWebp(input) };
  const improved = await improvePhoto(sharp, input);
  if (improved.upscale === 'applied') {
    try {
      return { bytes: await toProductWebp(improved.bytes, MAX_UPSCALED_BYTES), upscale: 'applied' };
    } catch {
      // The upload must not fail because of the extra step.
      return { bytes: await toProductWebp(input), upscale: 'unavailable' };
    }
  }
  return { bytes: await toProductWebp(input), upscale: improved.upscale };
}
