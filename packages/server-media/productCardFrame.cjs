'use strict';
// Manual cut-outs use the same 4:5 frame as the Admin crop preview. This is
// separate from the legacy worker/shadow placement used by existing assets.
const WIDTH = 1000, HEIGHT = 1250, OCCUPANCY = 0.88;
// maxScale: how far a small product may be enlarged (default: fill the frame).
async function frameProductCard(sharp, input, { maxScale = Infinity } = {}) {
  const { data, info } = await sharp(input, { limitInputPixels: 20_000_000, animated: false, failOn: 'warning' })
    .timeout({ seconds: 8 }).rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
    .toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let left = info.width, top = info.height, right = -1, bottom = -1;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    if (data[(y * info.width + x) * 4 + 3] <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  if (right < 0) return null;
  const w = right - left + 1, h = bottom - top + 1;
  const scale = Math.min(WIDTH * OCCUPANCY / w, HEIGHT * OCCUPANCY / h, maxScale);
  const width = Math.max(1, Math.round(w * scale)), height = Math.max(1, Math.round(h * scale));
  const product = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract({ left, top, width: w, height: h }).resize(width, height).png().toBuffer();
  return sharp({ create: { width: WIDTH, height: HEIGHT, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: product, left: Math.round((WIDTH - width) / 2), top: Math.round((HEIGHT - height) / 2) }])
    .webp({ quality: 92, alphaQuality: 100 }).toBuffer();
}
module.exports = { frameProductCard };
