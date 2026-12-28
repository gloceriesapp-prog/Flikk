export const PRODUCT_PHOTO_WIDTH = 1000;
export const PRODUCT_PHOTO_HEIGHT = 1250;
export const PRODUCT_PHOTO_OCCUPANCY = 0.88;
const RATIO = PRODUCT_PHOTO_WIDTH / PRODUCT_PHOTO_HEIGHT;

export type PhotoCrop = { mode: 'fit' | 'fill' | 'original'; x: number; y: number; zoom: number };
export type PhotoRect = { x: number; y: number; width: number; height: number };
export const DEFAULT_PHOTO_CROP: PhotoCrop = { mode: 'fit', x: 50, y: 50, zoom: 1 };

/** Already the card's exact size, so fitting it again would only shrink it. */
export async function isFittedPhoto(file: File): Promise<boolean> {
  const image = await createImageBitmap(file);
  const fitted = image.width === PRODUCT_PHOTO_WIDTH && image.height === PRODUCT_PHOTO_HEIGHT;
  image.close();
  return fitted;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));

/** Explicit fill mode may crop edges; the default fit mode preserves the product. */
export function productPhotoCropRect(width: number, height: number, crop: PhotoCrop): PhotoRect {
  if (!(width > 0 && height > 0)) throw new Error('This image has no readable dimensions.');
  const cropWidth = Math.min(width, height * RATIO) / clamp(crop.zoom, 1, 3);
  const cropHeight = cropWidth / RATIO;
  return { x: (width - cropWidth) * clamp(crop.x, 0, 100) / 100,
    y: (height - cropHeight) * clamp(crop.y, 0, 100) / 100, width: cropWidth, height: cropHeight };
}

/** Ignore transparent margins, never guess the product from an opaque background. */
export function productPhotoAlphaBounds(data: Uint8ClampedArray | Uint8Array, width: number, height: number): PhotoRect {
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  if (right < 0) throw new Error('This photo is fully transparent. Choose a visible product image.');
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

/** One draw plan for both preview and export. Fit is always centred on both axes. */
export function productPhotoDrawPlan(width: number, height: number, crop: PhotoCrop, bounds?: PhotoRect) {
  if (!(width > 0 && height > 0)) throw new Error('This image has no readable dimensions.');
  if (crop.mode === 'fill') return { source: productPhotoCropRect(width, height, crop), destination: { x: 0, y: 0, width: PRODUCT_PHOTO_WIDTH, height: PRODUCT_PHOTO_HEIGHT } };
  const source = bounds ?? { x: 0, y: 0, width, height };
  const scale = Math.min(PRODUCT_PHOTO_WIDTH / source.width, PRODUCT_PHOTO_HEIGHT / source.height)
    * PRODUCT_PHOTO_OCCUPANCY * clamp(crop.zoom, 0.5, 1.1);
  const w = source.width * scale, h = source.height * scale;
  return { source, destination: { x: (PRODUCT_PHOTO_WIDTH - w) / 2, y: (PRODUCT_PHOTO_HEIGHT - h) / 2, width: w, height: h } };
}

/** Bounded decoding for alpha analysis, so a large batch never keeps full RGBA copies. */
export function readProductPhotoBounds(image: HTMLImageElement): PhotoRect {
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Image editing is unavailable in this browser.');
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const box = productPhotoAlphaBounds(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
    return { x: box.x * image.naturalWidth / canvas.width, y: box.y * image.naturalHeight / canvas.height,
      width: box.width * image.naturalWidth / canvas.width, height: box.height * image.naturalHeight / canvas.height };
  } finally { canvas.width = canvas.height = 0; }
}

export async function cropProductPhoto(file: File, crop: PhotoCrop, signal?: AbortSignal): Promise<File> {
  signal?.throwIfAborted();
  if (crop.mode === 'original') return file;
  const url = URL.createObjectURL(file);
  const image = new Image();
  const canvas = document.createElement('canvas');
  try {
    image.src = url;
    await image.decode();
    signal?.throwIfAborted();
    const bounds = crop.mode === 'fit' ? readProductPhotoBounds(image) : undefined;
    const { source: s, destination: d } = productPhotoDrawPlan(image.naturalWidth, image.naturalHeight, crop, bounds);
    canvas.width = PRODUCT_PHOTO_WIDTH; canvas.height = PRODUCT_PHOTO_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image editing is unavailable in this browser.');
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, s.x, s.y, s.width, s.height, d.x, d.y, d.width, d.height);
    // Both encodings preserve the transparent padding around a centred product.
    const type = file.type === 'image/png' ? 'image/png' : 'image/webp';
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, 0.95));
    signal?.throwIfAborted();
    if (!blob) throw new Error('Could not crop this photo. Try keeping the original.');
    const extension = blob.type === 'image/png' ? 'png' : 'webp';
    return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}-card.${extension}`, { type: blob.type });
  } finally { URL.revokeObjectURL(url); canvas.width = canvas.height = 0; }
}
