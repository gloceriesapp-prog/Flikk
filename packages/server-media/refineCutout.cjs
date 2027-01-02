'use strict';
// Tidies a fresh rembg cut-out before it is framed: drops specks and grey
// patches, clears old background left in gaps, pulls the outline in and
// softens it, and repaints edge pixels with the product's own colour.
// It needs the original photo. Saved images with no original use cleanEdges.cjs.
// null = could not do it safely; the caller keeps the rembg cut-out.
// sharp is passed in (admin and backend each install their own copy).
const MAX_SIDE = 1600; // frameProductCard works at this size too; never enlarged
const VISIBLE = 8; // alpha above this can be seen
const SOLID = 200;
const SPECK_SHARE = 0.004; // of the largest piece
const FAINT_SHARE = 0.2; // a piece with no solid pixel, up to this share
const MAX_LOSS = 0.08; // of the product's half-or-more opaque pixels
const BG_SAMPLE_MATCH = 18; // largest channel difference from the background
const BG_PLAIN_SHARE = 0.85;
const GAP_MATCH = 22;
const GAP_MEAN_MATCH = 10;
const GAP_SHARP_EDGE = 40; // colour step round a real gap
const GAP_SHARP_SHARE = 0.6;
const PRODUCT_LIKE_BG = 0.08; // product shares the background colour: leave gaps

const raw = (data, width, height, channels) => ({ raw: { width, height, channels } });

function neighbours(p, width, height, diagonal, visit) {
  const x = p % width, y = (p - x) / width;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if ((!dx && !dy) || (!diagonal && dx && dy)) continue;
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < width && ny < height) visit(ny * width + nx);
  }
}

// Connected groups of the pixels that pass `inside`.
function regions(width, height, inside, diagonal) {
  const seen = new Uint8Array(width * height), found = [];
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || !inside(start)) continue;
    const pixels = [start];
    seen[start] = 1;
    for (let i = 0; i < pixels.length; i++) neighbours(pixels[i], width, height, diagonal, q => {
      if (!seen[q] && inside(q)) { seen[q] = 1; pixels.push(q); }
    });
    found.push(pixels);
  }
  return found;
}

// Steps from the nearest seed pixel, up to `limit` (limit + 1 = further away).
function distance(width, height, seed, limit) {
  const steps = new Int32Array(width * height).fill(limit + 1);
  let ring = [];
  for (let p = 0; p < steps.length; p++) if (seed(p)) { steps[p] = 0; ring.push(p); }
  for (let step = 1; step <= limit && ring.length; step++) {
    const next = [];
    for (const p of ring) neighbours(p, width, height, true, q => {
      if (steps[q] > step) { steps[q] = step; next.push(q); }
    });
    ring = next;
  }
  return steps;
}

function removeSpecks(alpha, width, height) {
  const pieces = regions(width, height, p => alpha[p] > VISIBLE, true);
  const largest = pieces.reduce((most, piece) => Math.max(most, piece.length), 0);
  for (const piece of pieces) {
    const faint = !piece.some(p => alpha[p] >= SOLID);
    if (piece.length < largest * SPECK_SHARE || (faint && piece.length < largest * FAINT_SHARE))
      for (const p of piece) alpha[p] = 0;
  }
}

// Soft haze that reaches well away from anything solid.
function removeHaze(alpha, width, height, reach) {
  const steps = distance(width, height, p => alpha[p] >= SOLID, reach);
  for (let p = 0; p < alpha.length; p++) if (alpha[p] < SOLID && steps[p] > reach) alpha[p] = 0;
}

const difference = (rgb, p, colour) => Math.max(Math.abs(rgb[p * 3] - colour[0]), Math.abs(rgb[p * 3 + 1] - colour[1]), Math.abs(rgb[p * 3 + 2] - colour[2]));

// The colour of a plain background, or null.
function plainBackground(rgb, alpha) {
  const samples = [];
  for (let p = 0; p < alpha.length; p++) if (alpha[p] <= VISIBLE) samples.push(p);
  if (samples.length < alpha.length * 0.05) return null;
  const colour = [0, 1, 2].map(channel => {
    const counts = new Uint32Array(256);
    for (const p of samples) counts[rgb[p * 3 + channel]]++;
    let seen = 0, value = 0;
    while (value < 255 && (seen += counts[value]) < samples.length / 2) value++;
    return value;
  });
  const close = samples.reduce((n, p) => n + (difference(rgb, p, colour) <= BG_SAMPLE_MATCH), 0);
  return close >= samples.length * BG_PLAIN_SHARE ? colour : null;
}

function clearGaps(rgb, alpha, width, height, unit) {
  const background = plainBackground(rgb, alpha);
  if (!background) return;
  const like = p => alpha[p] > VISIBLE && difference(rgb, p, background) <= GAP_MATCH;
  const depth = distance(width, height, p => alpha[p] <= VISIBLE, 4 * unit);
  let deep = 0, deepLike = 0;
  for (let p = 0; p < alpha.length; p++) if (depth[p] > 4 * unit) { deep++; if (like(p)) deepLike++; }
  const gaps = regions(width, height, like, false).filter(region => region.length >= 6 * unit * unit);
  // Gaps are deep too; a product that is itself this colour has far more of it.
  if (deep && deepLike / deep >= PRODUCT_LIKE_BG) return;
  const inRegion = new Uint8Array(alpha.length);
  for (const region of gaps) {
    const mean = [0, 0, 0];
    for (const p of region) { inRegion[p] = 1; for (let c = 0; c < 3; c++) mean[c] += rgb[p * 3 + c] / region.length; }
    // A real gap matches the background closely and ends sharply. A highlight
    // on the product fades into it.
    let around = 0, sharpStep = 0, open = false;
    if (Math.max(...mean.map((v, c) => Math.abs(v - background[c]))) <= GAP_MEAN_MATCH) {
      for (const p of region) neighbours(p, width, height, false, q => {
        if (alpha[q] <= VISIBLE) { open = true; return; }
        if (inRegion[q]) return;
        // Look two pixels further out, past the blend at the boundary.
        const x = q % width, y = (q - x) / width, px = p % width, py = (p - px) / width;
        const fx = Math.min(width - 1, Math.max(0, x + 2 * (x - px))), fy = Math.min(height - 1, Math.max(0, y + 2 * (y - py)));
        around++;
        if (difference(rgb, fy * width + fx, background) >= GAP_SHARP_EDGE) sharpStep++;
      });
      if (open || (around && sharpStep >= around * GAP_SHARP_SHARE)) for (const p of region) alpha[p] = 0;
    }
    for (const p of region) inRegion[p] = 0;
  }
}

function shrinkAndFeather(alpha, width, height, radius, strength) {
  for (let pass = 0; pass < radius; pass++) {
    const before = alpha.slice();
    for (let p = 0; p < alpha.length; p++) {
      if (!before[p]) continue;
      let low = before[p];
      neighbours(p, width, height, false, q => { if (before[q] < low) low = before[q]; });
      alpha[p] = Math.round(before[p] + (low - before[p]) * strength);
    }
  }
  // Two small blurs, then a little contrast: stair steps even out, edges stay crisp.
  let soft = alpha.slice();
  for (let pass = 0; pass < 2; pass++) {
    const next = soft.slice();
    for (let p = 0; p < soft.length; p++) {
      let sum = soft[p], count = 1;
      neighbours(p, width, height, true, q => { sum += soft[q]; count++; });
      next[p] = Math.round(sum / count);
    }
    soft = next;
  }
  for (let p = 0; p < alpha.length; p++) alpha[p] = Math.max(0, Math.min(255, Math.round((soft[p] - 128) * 1.4 + 128)));
}

// Edge pixels take the colour of the nearest solid pixel further in.
function removeSpill(data, width, height, band) {
  const depth = distance(width, height, p => data[p * 4 + 3] <= VISIBLE, band);
  const filled = new Uint8Array(width * height);
  let ring = [];
  for (let p = 0; p < filled.length; p++) if (depth[p] > band && data[p * 4 + 3] >= 250) { filled[p] = 1; ring.push(p); }
  for (let step = 0; step < band + 3 && ring.length; step++) {
    const next = [];
    for (const p of ring) neighbours(p, width, height, true, q => {
      if (filled[q] || !data[q * 4 + 3]) return;
      filled[q] = 1;
      data[q * 4] = data[p * 4]; data[q * 4 + 1] = data[p * 4 + 1]; data[q * 4 + 2] = data[p * 4 + 2];
      next.push(q);
    });
    ring = next;
  }
}

async function refineCutout(sharp, original, cutout) {
  const bounded = input => sharp(input, { limitInputPixels: 20_000_000, animated: false }).timeout({ seconds: 8 })
    .rotate().resize(MAX_SIDE, MAX_SIDE, { fit: 'inside', withoutEnlargement: true }).toColourspace('srgb');
  const { data, info } = await bounded(cutout).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const source = await bounded(original).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const side = Math.max(width, height);
  const unit = Math.max(1, Math.round(side / 1000));

  const alpha = new Uint8Array(width * height);
  for (let p = 0; p < alpha.length; p++) alpha[p] = data[p * 4 + 3];
  removeSpecks(alpha, width, height);
  const solidBefore = alpha.reduce((n, a) => n + (a >= 128), 0);
  if (!solidBefore) return null;
  removeHaze(alpha, width, height, 3 * unit);
  if (source.info.width === width && source.info.height === height && source.info.channels === 3)
    clearGaps(source.data, alpha, width, height, unit);
  // Under 800 px a whole pixel is too much of the product: shrink part of one.
  shrinkAndFeather(alpha, width, height, unit, Math.min(1, side / 800));
  if (alpha.reduce((n, a) => n + (a >= 128), 0) < solidBefore * (1 - MAX_LOSS)) return null;

  for (let p = 0; p < alpha.length; p++) data[p * 4 + 3] = alpha[p];
  removeSpill(data, width, height, 2 * unit);
  return sharp(data, raw(data, width, height, 4)).png().toBuffer();
}

module.exports = { refineCutout };
