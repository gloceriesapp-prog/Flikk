/** Extra locator for scaled/inset Gemini exports. Never searches the product centre. */
export type LogoRegion = { x: number; y: number; size: number; score: number };
type Pixels = { width: number; height: number; data: Uint8ClampedArray };

export function resizeLogoTemplate(source: Float32Array, size: number) {
  const edge = Math.sqrt(source.length), scale = (edge - 1) / (size - 1);
  const output = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sx = x * scale, sy = y * scale, x0 = Math.floor(sx), y0 = Math.floor(sy);
    const x1 = Math.min(edge - 1, x0 + 1), y1 = Math.min(edge - 1, y0 + 1);
    const top = source[y0 * edge + x0] * (1 - sx + x0) + source[y0 * edge + x1] * (sx - x0);
    const bottom = source[y1 * edge + x0] * (1 - sx + x0) + source[y1 * edge + x1] * (sx - x0);
    output[y * size + x] = top * (1 - sy + y0) + bottom * (sy - y0);
  }
  return output;
}

// Remove smooth illumination (plane + curvature) before comparing the symbol.
// A faint white logo on a plate shadow otherwise loses to the background's
// gradient even when its shape is an exact match. Orthogonal grid moments keep
// this bounded and avoid fitting a matrix for every search candidate.
export function logoCorrelation(image: Pixels, template: Float32Array, x: number, y: number, size: number, samples = 16) {
  const edge = Math.sqrt(template.length);
  let sum = 0, sumT = 0, squared = 0, squaredT = 0, cross = 0;
  let vx = 0, vy = 0, tx = 0, ty = 0, xx = 0;
  let vx2 = 0, vy2 = 0, vxy = 0, tx2 = 0, ty2 = 0, txy = 0, xx2 = 0, xxy = 0;
  const count = samples * samples;
  for (let row = 0; row < samples; row++) for (let col = 0; col < samples; col++) {
    const px = x + Math.round(col * (size - 1) / (samples - 1));
    const py = y + Math.round(row * (size - 1) / (samples - 1));
    const i = (py * image.width + px) * 4;
    const value = image.data[i] * .2126 + image.data[i + 1] * .7152 + image.data[i + 2] * .0722;
    const t = template[Math.round(row * (edge - 1) / (samples - 1)) * edge + Math.round(col * (edge - 1) / (samples - 1))];
    const qx = col - (samples - 1) / 2, qy = row - (samples - 1) / 2;
    const qx2 = qx * qx - (samples * samples - 1) / 12;
    const qy2 = qy * qy - (samples * samples - 1) / 12, qxy = qx * qy;
    vx += value * qx; vy += value * qy; tx += t * qx; ty += t * qy; xx += qx * qx;
    vx2 += value * qx2; vy2 += value * qy2; vxy += value * qxy;
    tx2 += t * qx2; ty2 += t * qy2; txy += t * qxy;
    xx2 += qx2 * qx2; xxy += qxy * qxy;
    sum += value; sumT += t; squared += value * value; squaredT += t * t; cross += value * t;
  }
  const variance = squared - sum * sum / count - (vx * vx + vy * vy) / xx - (vx2 * vx2 + vy2 * vy2) / xx2 - vxy * vxy / xxy;
  const templateVariance = squaredT - sumT * sumT / count - (tx * tx + ty * ty) / xx - (tx2 * tx2 + ty2 * ty2) / xx2 - txy * txy / xxy;
  if (variance / count < .5 || templateVariance <= 1e-8) return 0;
  const covariance = cross - sum * sumT / count - (vx * tx + vy * ty) / xx - (vx2 * tx2 + vy2 * ty2) / xx2 - vxy * txy / xxy;
  return Math.max(-1, Math.min(1, covariance / Math.sqrt(variance * templateVariance)));
}

export function locateInsetLogo(image: Pixels, template: Float32Array): LogoRegion | null {
  const scale = Math.min(1, 768 / Math.max(image.width, image.height));
  const width = Math.round(image.width * scale), height = Math.round(image.height * scale);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const source = (Math.min(image.height - 1, Math.round(y / scale)) * image.width + Math.min(image.width - 1, Math.round(x / scale))) * 4;
    data.set(image.data.subarray(source, source + 4), (y * width + x) * 4);
  }
  const preview = { width, height, data };
  let best: LogoRegion = { x: 0, y: 0, size: 0, score: 0 };
  const minSize = Math.max(16, Math.floor(Math.min(width, height) * .025));
  const maxSize = Math.min(100, Math.floor(Math.min(width, height) * .13));
  for (let size = minSize; size <= maxSize; size += 3) {
    for (let y = Math.floor(height * .64); y + size < height - 3; y += 3) {
      for (let x = Math.floor(width * .64); x + size < width - 3; x += 3) {
        const score = logoCorrelation(preview, template, x, y, size, 12);
        if (score > best.score) best = { x, y, size, score };
      }
    }
  }
  if (best.score < .78) return null;
  const coarse = { x: Math.round(best.x / scale), y: Math.round(best.y / scale), size: Math.round(best.size / scale) };
  const radius = Math.ceil(3 / scale);
  best = { ...coarse, score: 0 };
  for (let size = Math.max(12, coarse.size - radius); size <= coarse.size + radius; size++) {
    const alpha = resizeLogoTemplate(template, size);
    for (let y = Math.max(0, coarse.y - radius); y <= Math.min(image.height - size, coarse.y + radius); y++) {
      for (let x = Math.max(0, coarse.x - radius); x <= Math.min(image.width - size, coarse.x + radius); x++) {
        const score = logoCorrelation(image, alpha, x, y, size, 24);
        if (score > best.score) best = { x, y, size, score };
      }
    }
  }
  return best.score >= .87 ? best : null;
}

/** Restore a small confirmed logo patch using adjacent texture, with a feathered
 * boundary and colour compensation. This is a repair, not lossless recovery.
 * Always followed by the existing visual confirmation before anything uploads. */
export function repairLocatedLogo(image: Pixels, region: LogoRegion, template: Float32Array): Pixels | null {
  const { x, y, size } = region, pad = Math.max(5, Math.round(size * .08));
  const alpha = resizeLogoTemplate(template, size);
  if (x < pad || y < pad || x + size + pad >= image.width || y + size + pad >= image.height) return null;
  let best: { dx: number; dy: number; offsets: number[]; error: number } | undefined;
  for (const [dx, dy] of [[0, size + pad * 2], [-size - pad * 2, 0], [-size - pad * 2, size + pad * 2], [size + pad * 2, 0], [0, -size - pad * 2]]) {
    if (x + dx < pad || y + dy < pad || x + dx + size + pad >= image.width || y + dy + size + pad >= image.height) continue;
    const offsets = [0, 0, 0]; let count = 0;
    for (let row = 0; row < size; row += 2) for (let col = 0; col < size; col += 2) {
      if (row > 5 && row < size - 6 && col > 5 && col < size - 6) continue;
      const i = ((y + row) * image.width + x + col) * 4, j = ((y + row + dy) * image.width + x + col + dx) * 4;
      count++; for (let c = 0; c < 3; c++) offsets[c] += image.data[i + c] - image.data[j + c];
    }
    for (let c = 0; c < 3; c++) offsets[c] /= count;
    let error = 0;
    for (let row = 0; row < size; row += 3) for (let col = 0; col < size; col += 3) {
      if (alpha[row * size + col] > .015) continue;
      const i = ((y + row) * image.width + x + col) * 4, j = ((y + row + dy) * image.width + x + col + dx) * 4;
      for (let c = 0; c < 3; c++) error += (image.data[i + c] - image.data[j + c] - offsets[c]) ** 2;
    }
    if (!best || error < best.error) best = { dx, dy, offsets, error };
  }
  if (!best) return null;
  const data = image.data.slice();
  const first = -pad, last = size + pad - 1, span = last - first;
  const difference = (row: number, col: number, channel: number) => {
    const target = ((y + row) * image.width + x + col) * 4 + channel;
    const source = ((y + row + best.dy) * image.width + x + col + best.dx) * 4 + channel;
    return image.data[target] - image.data[source];
  };
  // Poisson blend: interpolate the boundary colour difference harmonically.
  // This preserves nearby texture without copying its lighting as a square,
  // or stretching individual boundary pixels into stripes across the patch.
  const patchEdge = size + pad * 2;
  const correction = new Float32Array(patchEdge * patchEdge * 3);
  for (let row = 0; row < patchEdge; row++) for (let col = 0; col < patchEdge; col++) {
    const u = col / span, v = row / span;
    for (let c = 0; c < 3; c++) {
      const corners = (1 - u) * (1 - v) * difference(first, first, c) + u * (1 - v) * difference(first, last, c) +
        (1 - u) * v * difference(last, first, c) + u * v * difference(last, last, c);
      correction[(row * patchEdge + col) * 3 + c] = (1 - u) * difference(row + first, first, c) + u * difference(row + first, last, c) +
        (1 - v) * difference(first, col + first, c) + v * difference(last, col + first, c) - corners;
    }
  }
  for (let pass = 0; pass < 180; pass++) {
    for (let row = 1; row < patchEdge - 1; row++) for (let col = 1; col < patchEdge - 1; col++) {
      const i = (row * patchEdge + col) * 3;
      for (let c = 0; c < 3; c++) correction[i + c] += 1.8 * ((correction[i - 3 + c] + correction[i + 3 + c] +
        correction[i - patchEdge * 3 + c] + correction[i + patchEdge * 3 + c]) / 4 - correction[i + c]);
    }
  }
  for (let row = -pad; row < size + pad; row++) for (let col = -pad; col < size + pad; col++) {
    const mix = Math.max(0, Math.min(1, (col + pad) / pad, (row + pad) / pad, (size + pad - 1 - col) / pad, (size + pad - 1 - row) / pad));
    const i = ((y + row) * image.width + x + col) * 4;
    const j = ((y + row + best.dy) * image.width + x + col + best.dx) * 4;
    for (let c = 0; c < 3; c++) {
      const offset = correction[((row + pad) * patchEdge + col + pad) * 3 + c];
      data[i + c] = Math.max(0, Math.min(255, Math.round(image.data[i + c] * (1 - mix) + (image.data[j + c] + offset) * mix)));
    }
  }
  // Do not call a repair successful if the same strong symbol remains.
  if (Math.abs(logoCorrelation({ ...image, data }, alpha, x, y, size, 24)) > .35) return null;
  return { width: image.width, height: image.height, data };
}
