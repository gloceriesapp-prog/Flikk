// Product photos use an 800x1040 (10:13) frame, the app's product tile
// (1 wide to 1.3 tall), without generated coloured borders.
// Prepared 10:13 artwork keeps its composition. Other photos lose plain outer
// borders first; then a photo close to the card's shape fills the card edge to
// edge (centre-cropping at most a sliver), and anything else fits whole with
// transparent gaps, so no colour band is ever baked in.
import sharp from 'sharp';

export const PRODUCT_IMAGE_WIDTH = 800;
export const PRODUCT_IMAGE_HEIGHT = 1040;
const CARD_RATIO = PRODUCT_IMAGE_WIDTH / PRODUCT_IMAGE_HEIGHT;
// Fill the card when the photo's shape is within 20% of 10:13: a square photo
// loses ~6% on each side; a much wider or taller one is shown whole instead.
export const FILL_MAX_RATIO_GAP = 0.2;

const open = (input: Buffer) =>
  sharp(input, { limitInputPixels: 20_000_000, animated: false, failOn: 'warning' }).timeout({ seconds: 8 }).rotate();

// A whole scene photo (fill it), not a product cut out on a plain background
// (never crop that): what is left after trimming still spans most of the
// original, and its corners are photo, not the background that was trimmed.
// ponytail: corner/coverage heuristic; a box shot edge-to-edge on white may
// still count as a scene. Swap for a saliency check if that shows up.
async function isScenePhoto(original: Buffer, trimmed: Buffer, info: { width: number; height: number }): Promise<boolean> {
  const full = await open(original).metadata();
  const fullWidth = (full.orientation ?? 1) >= 5 ? full.height! : full.width!;
  const fullHeight = (full.orientation ?? 1) >= 5 ? full.width! : full.height!;
  if (info.width < fullWidth * 0.7 || info.height < fullHeight * 0.7) return false;
  const [bg, trimmedPx] = await Promise.all([
    open(original).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
    sharp(trimmed).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
  ]);
  const background = [...bg.data.subarray(0, 4)];
  const at = (x: number, y: number) => [...trimmedPx.data.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 4)];
  // A little inside the corners: a trim can leave a 1–2px line of the band.
  const dx = Math.max(2, Math.round(info.width * 0.04));
  const dy = Math.max(2, Math.round(info.height * 0.04));
  const corners = [at(dx, dy), at(info.width - 1 - dx, dy), at(dx, info.height - 1 - dy), at(info.width - 1 - dx, info.height - 1 - dy)];
  const isBackground = (p: number[]) => p[3] < 200 || Math.abs(p[0] - background[0]) + Math.abs(p[1] - background[1]) + Math.abs(p[2] - background[2]) < 45;
  return corners.filter(isBackground).length <= 1;
}

async function hasPlainLightEdge(input: Buffer): Promise<boolean> {
  const { data } = await open(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return data[3] < 200 || (data[0] > 235 && data[1] > 235 && data[2] > 235);
}

// A solid frame: every edge has a strip of the corner colour of the same
// thickness along most of it (an older upload step padded photos this way). A
// coloured studio background is not a frame: how far it reaches varies row to
// row around the product, and what is left inside would be a thin strip.
// Returns the photo inside the frame.
async function detectFrame(input: Buffer): Promise<{ left: number; top: number; width: number; height: number } | null> {
  const { data, info } = await open(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const c = data.subarray(0, 4);
  const same = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return data[i + 3] > 240 && Math.abs(data[i] - c[0]) + Math.abs(data[i + 1] - c[1]) + Math.abs(data[i + 2] - c[2]) < 30;
  };
  const lines = (n: number) => Array.from({ length: 24 }, (_, k) => Math.round(n * (0.1 + 0.8 * (k / 23))));
  const run = (step: (i: number) => [number, number], max: number) => { let i = 0; while (i < max && same(...step(i))) i++; return i; };
  // The frame is the shortest run. It is clear-cut when most lines stop right
  // there; a photo whose own edge fades to the frame colour blurs one pair of
  // sides, so one clear-cut pair of opposite sides is enough.
  const side = (runs: number[]) => {
    const lo = Math.min(...runs);
    return { lo, clear: runs.filter((r) => r - lo <= 4).length >= runs.length * 0.5 };
  };
  const left = side(lines(height).map((y) => run((i) => [i, y], width)));
  const right = side(lines(height).map((y) => run((i) => [width - 1 - i, y], width)));
  const top = side(lines(width).map((x) => run((i) => [x, i], height)));
  const bottom = side(lines(width).map((x) => run((i) => [x, height - 1 - i], height)));
  if ([left, right, top, bottom].some((s) => s.lo < 12)) return null;
  if (!(left.clear && right.clear) && !(top.clear && bottom.clear)) return null;
  // A couple of pixels in, past the soft edge between frame and photo.
  const inset = 2;
  const box = { left: left.lo + inset, top: top.lo + inset,
    width: width - left.lo - right.lo - 2 * inset, height: height - top.lo - bottom.lo - 2 * inset };
  return box.width > width * 0.5 && box.height > height * 0.5 ? box : null;
}

// removeBand: also clean an image that is already 800x1040 but has a solid
// band baked in (photos saved by an older upload step).
export async function fitProductImage(input: Buffer, options: { removeBand?: boolean } = {}): Promise<Buffer> {
  const metadata = await open(input).metadata();
  // Metadata dimensions precede EXIF rotation. Check the displayed dimensions.
  const swapAxes = metadata.orientation != null && metadata.orientation >= 5;
  const width = swapAxes ? metadata.height : metadata.width;
  const height = swapAxes ? metadata.width : metadata.height;
  if (!options.removeBand && width && height && width * PRODUCT_IMAGE_HEIGHT === height * PRODUCT_IMAGE_WIDTH) {
    // Canva exports already define their margins. Preserve those pixels.
    return open(input).resize(PRODUCT_IMAGE_WIDTH, PRODUCT_IMAGE_HEIGHT).webp({ quality: 82 }).toBuffer();
  }
  // A framed photo: take the photo inside the frame and fill the card with it
  // (or show it whole if its shape is far from the card's).
  const frame = await detectFrame(input);
  if (frame) {
    const fill = Math.abs(frame.width / frame.height - CARD_RATIO) / CARD_RATIO <= FILL_MAX_RATIO_GAP;
    return open(input).extract(frame)
      .resize(PRODUCT_IMAGE_WIDTH, PRODUCT_IMAGE_HEIGHT, fill
        ? { fit: 'cover', position: 'centre' }
        : { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 82 })
      .toBuffer();
  }
  // Plain outer border (a solid band or empty margin) off first. A single
  // colour image has nothing to trim, so it is used as it is.
  const trimmed = await open(input).trim({ threshold: 12 }).toBuffer({ resolveWithObject: true })
    .catch(() => open(input).toBuffer({ resolveWithObject: true }));
  const fill = await isScenePhoto(input, trimmed.data, trimmed.info)
    && Math.abs(trimmed.info.width / trimmed.info.height - CARD_RATIO) / CARD_RATIO <= FILL_MAX_RATIO_GAP;
  // Shown whole: a white or clear margin is trimmed so the product shows
  // larger; a coloured studio background is part of the photo, so it is kept
  // (trimming it cut it unevenly into a thin strip).
  const source = fill || await hasPlainLightEdge(input) ? trimmed.data : await open(input).toBuffer();
  return sharp(source)
    .resize(PRODUCT_IMAGE_WIDTH, PRODUCT_IMAGE_HEIGHT, fill
      ? { fit: 'cover', position: 'centre' }
      : { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 82 })
    .toBuffer();
}

// For photos saved before this logic: a solid band of one colour at least
// 12px thick on two opposite edges.
async function hasSolidBand(input: Buffer): Promise<boolean> {
  const { data, info } = await open(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const base = data.subarray(0, 4);
  const same = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return data[i + 3] > 240 && Math.abs(data[i] - base[0]) + Math.abs(data[i + 1] - base[1]) + Math.abs(data[i + 2] - base[2]) < 30;
  };
  const columnsSolid = (xs: number[]) => xs.every((x) => { for (let y = 0; y < height; y += 6) if (!same(x, y)) return false; return true; });
  const rowsSolid = (ys: number[]) => ys.every((y) => { for (let x = 0; x < width; x += 6) if (!same(x, y)) return false; return true; });
  const edge = (n: number) => Array.from({ length: 12 }, (_, i) => i).map((i) => [i, n - 1 - i]).flat();
  return columnsSolid(edge(width)) || rowsSolid(edge(height));
}

// The cleaned photo when an existing one has a baked-in frame or band that
// the logic above actually removes (framed photo filled, scene photo filled,
// or a white margin trimmed);
// null when there is nothing to fix, so good photos are never re-saved.
export async function cleanBandedPhoto(input: Buffer): Promise<Buffer | null> {
  if (await detectFrame(input)) return fitProductImage(input, { removeBand: true });
  if (!(await hasSolidBand(input))) return null;
  const trimmed = await open(input).trim({ threshold: 12 }).toBuffer({ resolveWithObject: true }).catch(() => null);
  if (!trimmed) return null;
  const fill = await isScenePhoto(input, trimmed.data, trimmed.info)
    && Math.abs(trimmed.info.width / trimmed.info.height - CARD_RATIO) / CARD_RATIO <= FILL_MAX_RATIO_GAP;
  if (!fill && !(await hasPlainLightEdge(input))) return null;
  return fitProductImage(input, { removeBand: true });
}

// Upload warning: the product itself (photo minus its plain background) is
// smaller than half the cut-out safe box (648x668), so fitting it would
// enlarge it over 2x (workers/image-cutout flags that as "low resolution").
export const SMALL_PRODUCT_WIDTH = 324;
export const SMALL_PRODUCT_HEIGHT = 334;
export async function productAreaIsSmall(input: Buffer): Promise<boolean> {
  const { info } = await open(input).trim({ threshold: 12 }).toBuffer({ resolveWithObject: true })
    .catch(() => open(input).toBuffer({ resolveWithObject: true }));
  return info.width < SMALL_PRODUCT_WIDTH && info.height < SMALL_PRODUCT_HEIGHT;
}

// A background-removed cut-out (transparent PNG from rembg), framed the way
// the cut-out worker frames them (workers/image-cutout): transparent edges
// trimmed, scaled to touch the 720x856 safe box on its longer side, centred
// on a transparent 800x1040 canvas. Never filled: the app shows its tile
// colour and contact shadow through it.
export const CUTOUT_SAFE = { width: 720, height: 856 } as const;
export async function frameCutout(cutout: Buffer): Promise<Buffer> {
  const product = await sharp(cutout, { limitInputPixels: 20_000_000, animated: false }).timeout({ seconds: 8 }).ensureAlpha()
    .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 10 })
    .resize(CUTOUT_SAFE.width, CUTOUT_SAFE.height, { fit: 'inside' })
    .png().toBuffer();
  return sharp({ create: { width: PRODUCT_IMAGE_WIDTH, height: PRODUCT_IMAGE_HEIGHT, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: product, gravity: 'center' }])
    .webp({ quality: 82, alphaQuality: 100 })
    .toBuffer();
}
