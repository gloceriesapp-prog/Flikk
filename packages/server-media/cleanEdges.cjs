'use strict';
// Takes a leftover rim of the old background off a cut-out: a thin ring of one
// colour (grey, blue, white…), often in square blocks, saved inside the photo.
// It acts only when that colour makes up most of the outline AND the product
// itself hardly has it, so a white milk pack or a black packet is left alone.
// sharp is passed in (admin and backend each install their own copy).
const CLEAR = 8; // alpha at or below this is see-through
const RIM_DEPTH = 2; // the outline that is examined, px
const RIM_SHARE = 0.6; // the outline must be mostly one colour family
const INSIDE_SHARE = 0.08; // ...that the inside of the product hardly has
const BEYOND_SHARE = 0.15; // ...and that ends within the depth we remove
const DEPTH_RATIO = 90; // remove at most longer side / 90 px (about 1%)
const NEUTRAL_CHROMA = 24; // below: grey, black or white
const HUE_GAP = 28; // degrees: same colour family
const EDGE_TINT = 3; // px of the new edge recoloured from inside

function colour(data, p) {
  const r = data[p * 4], g = data[p * 4 + 1], b = data[p * 4 + 2];
  const max = Math.max(r, g, b), chroma = max - Math.min(r, g, b);
  if (!chroma) return { chroma, hue: 0 };
  const sector = max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
  return { chroma, hue: sector * 60 };
}

const median = values => values.sort((a, b) => a - b)[values.length >> 1] ?? 0;

// Steps in from the see-through area (0 = see-through).
function depths(data, width, height) {
  const depth = new Int32Array(width * height).fill(-1);
  let ring = [];
  for (let p = 0; p < depth.length; p++) if (data[p * 4 + 3] <= CLEAR) { depth[p] = 0; ring.push(p); }
  for (let step = 1; ring.length; step++) {
    const next = [];
    for (const p of ring) {
      const x = p % width, y = (p - x) / width;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const q = ny * width + nx;
        if (depth[q] === -1) { depth[q] = step; next.push(q); }
      }
    }
    ring = next;
  }
  return depth;
}

// Cleans the raw RGBA pixels in place. false: nothing to fix.
function cleanPixels(data, width, height) {
  const depth = depths(data, width, height);
  const reach = Math.max(6, Math.round(Math.max(width, height) / DEPTH_RATIO));
  const rim = [], beyond = [], inside = [];
  for (let p = 0; p < depth.length; p++) {
    const d = depth[p];
    if (d >= 1 && d <= RIM_DEPTH) rim.push(p);
    else if (d > reach + 2) { inside.push(p); if (d <= reach + 6) beyond.push(p); }
  }
  if (!rim.length || !inside.length) return false;

  const outline = rim.map(p => colour(data, p));
  const neutral = median(outline.map(c => c.chroma)) < NEUTRAL_CHROMA;
  const hue = median(outline.filter(c => c.chroma >= NEUTRAL_CHROMA).map(c => c.hue));
  const matches = p => {
    const c = colour(data, p);
    if (neutral) return c.chroma < NEUTRAL_CHROMA + 2;
    return c.chroma >= NEUTRAL_CHROMA && Math.min(Math.abs(c.hue - hue), 360 - Math.abs(c.hue - hue)) < HUE_GAP;
  };
  const share = list => list.filter(matches).length / Math.max(1, list.length);
  if (share(rim) <= RIM_SHARE || share(inside) >= INSIDE_SHARE || share(beyond) >= BEYOND_SHARE) return false;

  // Peel that colour from the outside inwards.
  const seen = new Uint8Array(width * height);
  let ring = [];
  for (let p = 0; p < depth.length; p++) if (!depth[p]) { seen[p] = 1; ring.push(p); }
  for (let step = 0; step < reach; step++) {
    const next = [];
    for (const p of ring) {
      const x = p % width, y = (p - x) / width;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const q = ny * width + nx;
        if (seen[q] || !matches(q)) continue;
        seen[q] = 1; data[q * 4 + 3] = 0; next.push(q);
      }
    }
    ring = next;
  }

  // Smooth the new edge (near the old outline only; the inside is not touched).
  const near = p => depth[p] <= reach + 2;
  for (let pass = 0; pass < 2; pass++) {
    const alpha = new Uint8Array(width * height);
    for (let p = 0; p < alpha.length; p++) alpha[p] = data[p * 4 + 3];
    for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
      const p = y * width + x;
      if (!alpha[p] || !near(p)) continue;
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += alpha[p + dy * width + dx];
      data[p * 4 + 3] = Math.min(alpha[p], Math.max(0, (sum / 9 - 64) * 1.5));
    }
  }

  // The last pixels still carry a tint of the old background: give them the
  // product's colour from just inside, deepest first.
  const edge = depths(data, width, height);
  for (let level = EDGE_TINT; level >= 1; level--) for (let p = 0; p < edge.length; p++) {
    if (edge[p] !== level || !near(p)) continue;
    const x = p % width, y = (p - x) / width, sum = [0, 0, 0];
    let count = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const q = ny * width + nx;
      if (edge[q] <= level) continue;
      count++;
      for (let c = 0; c < 3; c++) sum[c] += data[q * 4 + c];
    }
    if (count) for (let c = 0; c < 3; c++) data[p * 4 + c] = sum[c] / count;
  }
  return true;
}

// The cleaned WebP (same size), or null when there is nothing to fix.
async function cleanEdges(sharp, input) {
  const { data, info } = await sharp(input, { limitInputPixels: 4_000_000, animated: false })
    .toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (!cleanPixels(data, info.width, info.height)) return null;
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .webp({ quality: 92, alphaQuality: 100 }).toBuffer();
}

module.exports = { cleanEdges };
