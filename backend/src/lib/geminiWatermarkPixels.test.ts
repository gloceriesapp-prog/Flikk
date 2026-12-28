import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { expect, it } from 'vitest';
import { cleanGeminiPixels } from '../../../apps/admin/src/features/image-processing/gemini/cleanPixels';
import { cleanStarLogo, type Pixels } from '../../../apps/admin/src/features/image-processing/gemini/starLogo';

const clean = (image: Pixels) => cleanGeminiPixels(image as ImageData);

/** A lit, grainy background, optionally with a white star at the given strength. */
function sample(width: number, height: number, star?: { r: number; margin: number; opacity: number }, base = 80) {
  const data = new Uint8ClampedArray(width * height * 4);
  let seed = 17;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    let cover = 0;
    if (star && Math.abs(x - width + star.margin) <= star.r + 1 && Math.abs(y - height + star.margin) <= star.r + 1) {
      const cx = width - star.margin, cy = height - star.margin;
      for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) {
        const u = Math.abs(x - cx + (sx - 1.5) / 4) / star.r, v = Math.abs(y - cy + (sy - 1.5) / 4) / star.r;
        if (u ** 0.73 + v ** 0.73 <= 1) cover += 1 / 16;
      }
    }
    const a = cover * (star?.opacity ?? 0);
    const value = base + x * 0.04 + y * 0.02 + (seed >>> 29);
    const i = (y * width + x) * 4;
    for (let c = 0; c < 3; c++) data[i + c] = Math.round(a * 255 + (1 - a) * (value + c * 6));
    data[i + 3] = 255;
  }
  return { width, height, data };
}

const meanError = (a: Pixels, b: Pixels, cx: number, cy: number, reach: number) => {
  let total = 0, count = 0;
  for (let y = cy - reach; y <= cy + reach; y++) for (let x = cx - reach; x <= cx + reach; x++) {
    const i = (y * a.width + x) * 4;
    total += Math.abs(a.data[i]! - b.data[i]!); count++;
  }
  return total / count;
};

it.each([
  ['standard', 1024, 1024, { r: 30, margin: 72, opacity: 0.5 }, 80],
  ['portrait', 1440, 1800, { r: 52, margin: 110, opacity: 0.5 }, 80],
  ['faint', 1024, 1024, { r: 34, margin: 90, opacity: 0.28 }, 80],
  ['pale background', 1024, 1024, { r: 30, margin: 72, opacity: 0.5 }, 150],
])('removes a drawn %s star', (_name, width, height, star, base) => {
  const marked = sample(width, height, star, base), original = sample(width, height, undefined, base);
  const input = marked.data.slice();
  const output = clean(marked)!;
  expect(output).not.toBeNull();
  const cx = width - star.margin, cy = height - star.margin;
  expect(meanError(output, original, cx, cy, star.r)).toBeLessThan(meanError(marked, original, cx, cy, star.r) / 4);
  expect(Buffer.from(marked.data).equals(Buffer.from(input))).toBe(true);
});

it('changes nothing outside the small box around the star', () => {
  const marked = sample(1024, 1024, { r: 30, margin: 72, opacity: 0.5 });
  const output = clean(marked)!;
  let changedOutside = 0;
  for (let y = 0; y < 1024; y++) for (let x = 0; x < 1024; x++) {
    if (Math.abs(x - 952) <= 40 && Math.abs(y - 952) <= 40) continue;
    const i = (y * 1024 + x) * 4;
    for (let c = 0; c < 4; c++) if (output.data[i + c] !== marked.data[i + c]) changedOutside++;
  }
  expect(changedOutside).toBe(0);
});

it.each(['plain', 'circle', 'square'])('skips a %s picture', kind => {
  const image = sample(1024, 1024);
  for (let y = 900; y < 1000; y++) for (let x = 900; x < 1000; x++) {
    const inside = kind === 'circle' ? Math.hypot(x - 952, y - 952) < 30 : kind === 'square' && Math.abs(x - 952) < 30 && Math.abs(y - 952) < 30;
    if (inside) image.data.fill(220, (y * 1024 + x) * 4, (y * 1024 + x) * 4 + 3);
  }
  expect(clean(image)).toBeNull();
});

it('rejects oversized dimensions before searching', () => {
  expect(() => clean({ width: 5000, height: 5000, data: new Uint8ClampedArray(0) })).toThrow('20 megapixels');
});

async function load(path: string) {
  const { data, info } = await sharp(await readFile(new URL(path, import.meta.url))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8ClampedArray(data) };
}

// The actual public uploads: scaled to 1440x1620 with the logo inset from the corner.
it.each(['gemini-inset.webp', 'gemini-ajmir.webp'])('finds the logo in %s', async fixture => {
  const found = cleanStarLogo(await load(`./__fixtures__/${fixture}`))!;
  expect(found.star.cx).toBeGreaterThan(1220); expect(found.star.cx).toBeLessThan(1290);
  expect(found.star.cy).toBeGreaterThan(1320); expect(found.star.cy).toBeLessThan(1380);
}, 30_000);

// A lamp glow once matched the shape.
it('skips the Diwali illustration', async () => {
  expect(clean(await load('../../../apps/customer/assets/illustrations/diwali-section.webp'))).toBeNull();
});

it('finds a logo moved inward by re-centring only when asked to look wider', () => {
  const marked = sample(1024, 1024, { r: 34, margin: 390, opacity: 0.5 });
  expect(clean(marked)).toBeNull();
  const found = cleanStarLogo(marked, true)!;
  expect(Math.abs(found.star.cx - 634)).toBeLessThan(4);
  expect(Math.abs(found.star.cy - 634)).toBeLessThan(4);
}, 30_000);

it('keeps the transparency of a cut-out', () => {
  const marked = sample(1024, 1024, { r: 34, margin: 200, opacity: 0.5 });
  // See-through from just below the middle of the logo, as background removal leaves it.
  for (let y = 835; y < 1024; y++) for (let x = 0; x < 1024; x++) marked.data.fill(0, (y * 1024 + x) * 4, (y * 1024 + x) * 4 + 4);
  const output = cleanStarLogo(marked, true)?.image ?? marked;
  let changed = 0;
  for (let y = 0; y < 1024; y++) for (let x = 0; x < 1024; x++) {
    const i = (y * 1024 + x) * 4;
    if (marked.data[i + 3] === 0 && [0, 1, 2, 3].some(c => output.data[i + c] !== marked.data[i + c])) changed++;
  }
  expect(changed).toBe(0);
}, 30_000);
