/**
 * Finds the visible four-point Gemini star near the bottom-right corner and
 * reverses its white overlay. Only pixels inside the star's small box change.
 * The star is |x/r|^p + |y/r|^p <= 1 with p < 1 (curved-in sides).
 */
export type Pixels = { width: number; height: number; data: Uint8ClampedArray };
export type Star = { cx: number; cy: number; r: number; p: number; soft: number; opacity: number; score: number };
type Luma = { width: number; height: number; data: Float32Array };

// Peak strength of the overlay in the reference logo. Some exports are fainter,
// so each image's own value is estimated and then fitted.
const OPACITY = 0.5, MIN_OPACITY = 0.15, MAX_OPACITY = 0.6;
const SHAPE = 0.73;
// All as shares of the short side. A new download has the logo in the corner,
// about the same distance from both edges (cropped copies drift by ~6%). A saved
// photo may have been cut out and re-centred, which moves the logo inward.
// Away from the corner a lookalike is likelier, so the wide search also demands
// the logo's own strength (0.5), steady around the outline.
const CORNER_SEARCH = { area: 0.3, skew: 0.08, minRadius: 0.02, maxRadius: 0.05, strict: false };
const WIDE_SEARCH = { area: 0.6, skew: 1, minRadius: 0.015, maxRadius: 0.07, strict: true };
type Search = typeof CORNER_SEARCH;
const MIN_EDGE_SHARE = 0.8;
const MIN_SCORE = 0.75;
const MIN_EVEN_STRENGTH = 0.08;

/** Brightness as seen on screen: transparent parts of a cut-out read as white. */
function brightness(data: Uint8ClampedArray, i: number) {
  const opaque = data[i + 3]! / 255;
  return (data[i]! * 0.2126 + data[i + 1]! * 0.7152 + data[i + 2]! * 0.0722) * opaque + 255 * (1 - opaque);
}

function lumaPreview(image: Pixels, scale: number, area: number): Luma {
  const width = Math.round(image.width * scale), height = Math.round(image.height * scale);
  const data = new Float32Array(width * height);
  const step = Math.max(1, Math.floor(1 / scale));
  // Only the searched corner is needed (plus room for the outline around it).
  const reach = Math.min(width, height) * (area + 0.12);
  for (let y = Math.max(0, Math.floor(height - reach)); y < height; y++) {
    for (let x = Math.max(0, Math.floor(width - reach)); x < width; x++) {
      const left = Math.min(image.width - step, Math.floor(x / scale));
      const top = Math.min(image.height - step, Math.floor(y / scale));
      let sum = 0;
      for (let dy = 0; dy < step; dy++) for (let dx = 0; dx < step; dx++) {
        sum += brightness(image.data, ((top + dy) * image.width + left + dx) * 4);
      }
      data[y * width + x] = sum / (step * step);
    }
  }
  return { width, height, data };
}

/** Point pairs just inside and just outside the outline, as offsets from the centre. */
function outlinePairs(r: number, p: number) {
  const gap = Math.max(1.5, r * 0.09);
  const pairs: number[] = [];
  for (let k = 0; k < 14; k++) {
    // Stops short of the thin tips, where there is no room for an inside point.
    const u = 0.04 + (k / 13) * 0.6;
    const v = (1 - u ** p) ** (1 / p);
    for (const [a, b] of u < v ? [[u, v], [v, u]] : [[u, v]]) {
      const nx = a! ** (p - 1), ny = b! ** (p - 1), length = Math.hypot(nx, ny);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const x = sx * a! * r, y = sy * b! * r, ox = sx * nx / length * gap, oy = sy * ny / length * gap;
        pairs.push(Math.round(x - ox), Math.round(y - oy), Math.round(x + ox), Math.round(y + oy));
      }
    }
  }
  return pairs;
}

/** How closely the brightness around (cx, cy) follows the star's shape, ignoring smooth (flat or curved) lighting. */
function shapeMatch(luma: Luma, mask: Float32Array, half: number, cx: number, cy: number) {
  const side = half * 2 + 1, mid = half * (half + 1) / 3; // mean of x² on the grid
  let n = 0, sum = 0, square = 0, m = 0, mm = 0, cross = 0;
  // Lighting terms x, y, x², y², xy are orthogonal on a centred grid.
  const norm = [0, 0, 0, 0, 0], value = [0, 0, 0, 0, 0], shape = [0, 0, 0, 0, 0];
  for (let row = 0; row < side; row++) for (let col = 0; col < side; col++) {
    const v = luma.data[(cy - half + row) * luma.width + cx - half + col]!;
    const t = mask[row * side + col]!, x = col - half, y = row - half;
    n++; sum += v; square += v * v; m += t; mm += t * t; cross += v * t;
    const terms = [x, y, x * x - mid, y * y - mid, x * y];
    for (let k = 0; k < 5; k++) { const b = terms[k]!; norm[k]! += b * b; value[k]! += v * b; shape[k]! += t * b; }
  }
  let variance = square - sum * sum / n, maskVariance = mm - m * m / n, covariance = cross - sum * m / n;
  for (let k = 0; k < 5; k++) {
    variance -= value[k]! ** 2 / norm[k]!;
    maskVariance -= shape[k]! ** 2 / norm[k]!;
    covariance -= value[k]! * shape[k]! / norm[k]!;
  }
  if (variance <= n * 0.25 || maskVariance <= 0) return 0;
  return covariance / Math.sqrt(variance * maskVariance);
}

function starAlpha(dx: number, dy: number, r: number, p: number, soft: number, opacity = OPACITY) {
  const x = Math.abs(dx), y = Math.abs(dy), distance = Math.hypot(x, y);
  if (distance >= r + soft) return 0;
  if (distance < 0.5) return opacity;
  const c = x / distance, s = y / distance;
  const edge = r / (c ** p + s ** p) ** (1 / p);
  // Turn the distance along the ray into distance from the curved side.
  const nx = Math.max(c, 0.02) ** (p - 1), ny = Math.max(s, 0.02) ** (p - 1);
  const slant = Math.max(0.35, (c * nx + s * ny) / Math.hypot(nx, ny));
  return opacity * Math.max(0, Math.min(1, 0.5 + (edge - distance) * slant / soft));
}

const median = (sorted: number[]) => sorted[sorted.length >> 1];

/** Overlay strength implied by each inside/outside pair, sorted: in = out + a * (255 - out). */
function strengths(luma: Luma, centre: number, offsets: Int32Array) {
  const values: number[] = [];
  for (let i = 0; i < offsets.length; i += 2) {
    const inside = luma.data[centre + offsets[i]!]!, outside = luma.data[centre + offsets[i + 1]!]!;
    if (outside < 250) values.push((inside - outside) / (255 - outside));
  }
  return values.sort((a, b) => a - b);
}

const clampOpacity = (value = OPACITY) => Math.max(MIN_OPACITY, Math.min(MAX_OPACITY, value));

/** Around 0.5 everywhere. `slack` allows for the rough position before fitting. */
function isLogoStrength(sorted: number[], slack: number) {
  const at = (share: number) => sorted[Math.floor(sorted.length * share)] ?? 0;
  return at(0.25) >= 0.3 - slack && at(0.5) >= 0.4 - slack && at(0.5) <= 0.6 + slack && at(0.75) <= 0.65 + slack;
}

function findStar(image: Pixels, search: Search): Star | null {
  const short = Math.min(image.width, image.height);
  const scale = Math.min(1, 800 / short);
  const luma = lumaPreview(image, scale, search.area);
  const small = Math.min(luma.width, luma.height), area = small * search.area, skew = small * search.skew;
  let best: Star | null = null;
  const lowest = Math.max(6, Math.floor(small * search.minRadius)), highest = Math.ceil(small * search.maxRadius);
  for (let r = lowest; r <= highest; r += Math.max(1, Math.round(r * 0.06))) {
    const half = Math.ceil(r * 1.35), side = half * 2 + 1;
    const mask = new Float32Array(side * side);
    for (let row = 0; row < side; row++) for (let col = 0; col < side; col++) {
      mask[row * side + col] = starAlpha(col - half, row - half, r, SHAPE, 1.5);
    }
    const pairs = outlinePairs(r, SHAPE);
    const offsets = Int32Array.from({ length: pairs.length / 2 }, (_, i) => pairs[i * 2 + 1]! * luma.width + pairs[i * 2]!);
    const count = offsets.length / 2;
    const tryAt = (cx: number, cy: number, minShare: number) => {
      if (cx < half || cy < half || cx >= luma.width - half || cy >= luma.height - half) return;
      if (Math.abs((luma.width - cx) - (luma.height - cy)) > skew) return;
      const centre = cy * luma.width + cx, allowedMisses = Math.floor(count * (1 - minShare));
      let misses = 0;
      for (let i = 0; i < offsets.length && misses <= allowedMisses; i += 2) {
        if (luma.data[centre + offsets[i]!]! - luma.data[centre + offsets[i + 1]!]! < 1.5) misses++;
      }
      if (misses > allowedMisses) return false;
      if (misses > count * (1 - MIN_EDGE_SHARE)) return true;
      const score = (1 - misses / count + shapeMatch(luma, mask, half, cx, cy)) / 2;
      if (score >= MIN_SCORE && score > (best?.score ?? 0)) {
        const found = strengths(luma, centre, offsets);
        if (search.strict && !isLogoStrength(found, 0.05)) return true;
        best = { cx: cx / scale, cy: cy / scale, r: r / scale, p: SHAPE, soft: 1.5, opacity: clampOpacity(median(found)), score };
      }
      return true;
    };
    for (let cy = Math.floor(luma.height - area); cy < luma.height - half; cy += 2) {
      for (let cx = Math.floor(luma.width - area); cx < luma.width - half; cx += 2) {
        // A near miss is rechecked one pixel around, so the grid does not decide.
        if (!tryAt(cx, cy, MIN_EDGE_SHARE - 0.08)) continue;
        for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) if (dx || dy) tryAt(cx + dx, cy + dy, MIN_EDGE_SHARE);
      }
    }
  }
  return best;
}

/** Nudges position, size, curve and softness to the best match, then solves the strength. */
function fitStar(image: Pixels, start: Star, strict: boolean): Star | null {
  const half = Math.ceil(start.r * 1.35), side = half * 2 + 1;
  const left = Math.max(0, Math.min(image.width - side, Math.round(start.cx) - half));
  const top = Math.max(0, Math.min(image.height - side, Math.round(start.cy) - half));
  const luma: Luma = { width: side, height: side, data: new Float32Array(side * side) };
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const i = ((top + y) * image.width + left + x) * 4;
    luma.data[y * side + x] = brightness(image.data, i);
  }
  const mask = new Float32Array(side * side);
  const match = (star: Star) => {
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      mask[y * side + x] = starAlpha(left + x - star.cx, top + y - star.cy, star.r, star.p, star.soft);
    }
    return shapeMatch(luma, mask, half, half, half);
  };
  let best = start, highest = match(start);
  const limits = { cx: [start.cx - 6, start.cx + 6], cy: [start.cy - 6, start.cy + 6], r: [start.r * 0.85, start.r * 1.15], p: [0.66, 0.82], soft: [0.8, 3] } as const;
  const keys = ['cx', 'cy', 'r', 'p', 'soft'] as const;
  for (const [move, scale] of [[3, 1], [1.5, 0.5], [0.75, 0.25], [0.35, 0.12]] as const) {
    const steps = { cx: move, cy: move, r: move, p: 0.04 * scale, soft: 0.8 * scale };
    let improved = true;
    for (let round = 0; improved && round < 6; round++) {
      improved = false;
      for (const key of keys) for (const direction of [-1, 1]) {
        const value = best[key] + direction * steps[key];
        if (value < limits[key][0] || value > limits[key][1]) continue;
        const candidate = { ...best, [key]: value };
        const matched = match(candidate);
        if (matched > highest) { best = candidate; highest = matched; improved = true; }
      }
    }
  }
  const pairs = outlinePairs(best.r, best.p);
  const offsets = Int32Array.from({ length: pairs.length / 2 }, (_, i) => pairs[i * 2 + 1]! * side + pairs[i * 2]!);
  const centre = Math.round(best.cy - top) * side + Math.round(best.cx - left);
  const found = strengths(luma, centre, offsets);
  // An overlay brightens the whole outline; a lamp glow or glint leaves parts of it flat.
  if ((found[Math.floor(found.length * 0.1)] ?? 0) < MIN_EVEN_STRENGTH) return null;
  if (strict && !isLogoStrength(found, 0)) return null;
  return { ...best, opacity: clampOpacity(median(found)) };
}

function removeStar(image: Pixels, star: Star): Pixels {
  const data = image.data.slice();
  const margin = Math.max(2, Math.ceil(star.soft) + 1), reach = Math.ceil(star.r + margin + 1);
  const left = Math.max(1, Math.floor(star.cx - reach)), right = Math.min(image.width - 2, Math.ceil(star.cx + reach));
  const top = Math.max(1, Math.floor(star.cy - reach)), bottom = Math.min(image.height - 2, Math.ceil(star.cy + reach));
  const edge: number[] = [];
  for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
    const i = (y * image.width + x) * 4, dx = x - star.cx, dy = y - star.cy;
    if (image.data[i + 3]! < 250) continue;
    const a = starAlpha(dx, dy, star.r, star.p, star.soft, star.opacity);
    if (a > 0) for (let c = 0; c < 3; c++) data[i + c] = Math.round((image.data[i + c]! - a * 255) / (1 - a));
    if (starAlpha(dx, dy, star.r + margin, star.p, 1) > 0 && starAlpha(dx, dy, star.r - margin, star.p, 1) < OPACITY) edge.push(i);
  }
  // Inpaint the thin outline only: relax each pixel toward its neighbours.
  const row = image.width * 4;
  for (let c = 0; c < 3; c++) {
    const values = new Float32Array(edge.map(i => data[i + c]!));
    const slot = new Map(edge.map((i, index) => [i, index]));
    const at = (i: number, own: number) => {
      const index = slot.get(i);
      return index !== undefined ? values[index]! : data[i + 3]! < 250 ? own : data[i + c]!;
    };
    for (let pass = 0; pass < 60; pass++) {
      for (let k = 0; k < edge.length; k++) {
        const i = edge[k]!;
        const own = values[k]!;
        values[k] = (at(i - 4, own) + at(i + 4, own) + at(i - row, own) + at(i + row, own)) / 4;
      }
    }
    edge.forEach((i, k) => { data[i + c] = Math.round(values[k]!); });
  }
  return { width: image.width, height: image.height, data };
}

/**
 * Null when no star is found; the input is never modified. `wide` also looks
 * further in from the corner, for a saved photo the admin asked to clean.
 */
export function cleanStarLogo(image: Pixels, wide = false): { image: Pixels; star: Star } | null {
  for (const search of wide ? [CORNER_SEARCH, WIDE_SEARCH] : [CORNER_SEARCH]) {
    const found = findStar(image, search);
    const star = found && fitStar(image, found, search.strict);
    if (star) return { image: removeStar(image, star), star };
  }
  return null;
}
