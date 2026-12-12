'use strict';
// Where a cut-out product sits in its image: centred both ways AND standing on
// the app's contact shadow (theme/productShadow.ts baseLineRatio) with no gap.
//   - transparent edges trimmed (pixels with alpha <= ALPHA_MIN are haze),
//   - a transparent canvas sized to the product (not always square): 8% padding
//     at the sides, 10% above and 10% below, so the product is centred
//     horizontally and vertically and its lowest row ends at BASE_LINE (90%)
//     of the height, where the app centres the shadow,
//   - the longer side SIZE px (the 800px upload limit).
// The app shows the image whole and centred in its box and reads its real
// shape when it loads, so the shadow follows any aspect ratio.
// sharp is passed in (admin and backend each install their own copy).
const SIZE = 800;
const BASE_LINE = 0.9; // also the top padding: 1 - BASE_LINE = 10%
const PADDING = 0.08; // left and right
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
  // Canvas that leaves the padding around the product, scaled so its longer
  // side is SIZE.
  const canvasWidth0 = box.width / (1 - 2 * PADDING);
  const canvasHeight0 = box.height / (2 * BASE_LINE - 1);
  const scale = SIZE / Math.max(canvasWidth0, canvasHeight0);
  const width = Math.max(1, Math.round(box.width * scale));
  const height = Math.max(1, Math.round(box.height * scale));
  const canvasWidth = Math.max(width, Math.round(canvasWidth0 * scale));
  const canvasHeight = Math.max(height, Math.round(canvasHeight0 * scale));
  const baseLine = Math.round(canvasHeight * BASE_LINE);
  // The resized product is its own bitmap, composited so its last row ends on
  // the base line: resampling can't spill below it.
  const placed = await product.resize(width, height, { fit: 'fill', kernel: scale < 1 ? 'lanczos3' : 'cubic' }).png().toBuffer();
  return sharp({ create: { width: canvasWidth, height: canvasHeight, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: placed, left: Math.round((canvasWidth - width) / 2), top: baseLine - height }])
    .webp({ quality: 82, alphaQuality: 100 })
    .toBuffer();
}

// Already placed by this rule (centred, ending on the base line)? Lets the
// backfill skip images it has already re-placed.
async function isPlaced(sharp, input) {
  try {
    const { info, box } = await opaqueBox(sharp, input);
    if (!box) return false;
    const bottomOk = Math.abs(box.top + box.height - Math.round(info.height * BASE_LINE)) <= 2;
    const verticalOk = Math.abs(box.top - (info.height - (box.top + box.height))) <= 3;
    const horizontalOk = Math.abs(box.left - (info.width - (box.left + box.width))) <= 3;
    return bottomOk && verticalOk && horizontalOk;
  } catch {
    return false;
  }
}

module.exports = { placeCutout, isPlaced, PLACEMENT: { size: SIZE, baseLine: BASE_LINE, padding: PADDING, alphaMin: ALPHA_MIN } };
