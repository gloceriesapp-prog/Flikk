'use strict';
// Where a cut-out product sits in its image, so it stands ON the app's contact
// shadow (theme/productShadow.ts baseLineRatio) with no gap:
//   - transparent edges trimmed (pixels with alpha <= ALPHA_MIN are haze),
//   - a square transparent canvas, SIZE px (the 800px upload limit),
//   - scaled to fit inside the top/side padding (8%) and the base line,
//   - horizontally centred, BOTTOM-aligned: its lowest opaque row ends exactly
//     at BASE_LINE of the height, where the shadow ellipse is centred.
// sharp is passed in (admin and backend each install their own copy).
const SIZE = 800;
const BASE_LINE = 0.9;
const PADDING = 0.08;
const ALPHA_MIN = 8;
const ANALYSE_MAX = 1600; // bounding-box search on a bounded copy

async function opaqueBox(sharp, input) {
  const { data, info } = await sharp(input, { limitInputPixels: 20_000_000, animated: false }).rotate()
    .resize(ANALYSE_MAX, ANALYSE_MAX, { fit: 'inside', withoutEnlargement: true })
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let left = info.width, top = info.height, right = -1, bottom = -1;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * 4 + 3] <= ALPHA_MIN) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  return { data, info, box: right < 0 ? null : { left, top, width: right - left + 1, height: bottom - top + 1 } };
}

// Returns the placed WebP, or null when the image has nothing opaque.
async function placeCutout(sharp, input) {
  const { data, info, box } = await opaqueBox(sharp, input);
  if (!box) return null;
  const product = sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).extract(box);
  const maxWidth = SIZE * (1 - 2 * PADDING);
  const maxHeight = SIZE * (BASE_LINE - PADDING);
  const scale = Math.min(maxWidth / box.width, maxHeight / box.height);
  const width = Math.max(1, Math.round(box.width * scale));
  const height = Math.max(1, Math.round(box.height * scale));
  const baseLine = Math.round(SIZE * BASE_LINE);
  // The resized product is its own bitmap, composited so its last row ends on
  // the base line: resampling can't spill below it.
  const placed = await product.resize(width, height, { fit: 'fill', kernel: scale < 1 ? 'lanczos3' : 'cubic' }).png().toBuffer();
  return sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: placed, left: Math.round((SIZE - width) / 2), top: baseLine - height }])
    .webp({ quality: 82, alphaQuality: 100 })
    .toBuffer();
}

// Already placed by this rule (square, product ending on the base line)?
// Lets the backfill skip images it has already re-placed.
async function isPlaced(sharp, input) {
  try {
    const { info, box } = await opaqueBox(sharp, input);
    if (!box || info.width !== info.height) return false;
    return Math.abs(box.top + box.height - Math.round(info.height * BASE_LINE)) <= 1;
  } catch {
    return false;
  }
}

module.exports = { placeCutout, isPlaced, PLACEMENT: { size: SIZE, baseLine: BASE_LINE, padding: PADDING, alphaMin: ALPHA_MIN } };
