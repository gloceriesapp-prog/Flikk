import { expect, it } from 'vitest';
import { createWatermarkEngine, detectWatermarkConfig, calculateWatermarkPosition } from '../../../apps/admin/node_modules/@pilio/gemini-watermark-remover/src/sdk/image-data.js';
import { cleanGeminiPixels } from '../../../apps/admin/src/features/image-processing/gemini/cleanPixels';

it('removes a known Gemini alpha watermark without resizing the photograph', async () => {
  const width = 1024, height = 1024;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    data[i] = 70 + Math.floor(x / 32); data[i + 1] = 90 + Math.floor(y / 32); data[i + 2] = 110; data[i + 3] = 255;
  }
  const original = data.slice();
  const config = detectWatermarkConfig(width, height);
  const position = calculateWatermarkPosition(width, height, config);
  const engine = await createWatermarkEngine();
  const alpha = await engine.getAlphaMap(config.logoSize);
  for (let y = 0; y < position.height; y++) for (let x = 0; x < position.width; x++) {
    const i = ((position.y + y) * width + position.x + x) * 4;
    const a = alpha[y * position.width + x]!;
    for (let channel = 0; channel < 3; channel++) data[i + channel] = Math.round(a * 255 + (1 - a) * data[i + channel]!);
  }
  const watermarked = data.slice();
  const output = await cleanGeminiPixels({ width, height, data } as ImageData);
  expect(output).not.toBeNull(); expect(output?.width).toBe(width); expect(output?.height).toBe(height);
  let before = 0, after = 0;
  for (let y = 0; y < position.height; y++) for (let x = 0; x < position.width; x++) {
    const i = ((position.y + y) * width + position.x + x) * 4;
    for (let c = 0; c < 3; c++) { before += Math.abs(watermarked[i + c]! - original[i + c]!); after += Math.abs(output!.data[i + c]! - original[i + c]!); }
  }
  expect(after).toBeLessThan(before / 2);
});
it('does not alter a plain unmarked image', async () => {
  const data = new Uint8ClampedArray(256 * 256 * 4).fill(100);
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  const original = data.slice();
  expect(await cleanGeminiPixels({ width: 256, height: 256, data } as ImageData)).toBeNull();
  expect(data).toEqual(original);
});
it('rejects oversized dimensions before running the algorithm', async () => {
  await expect(cleanGeminiPixels({ width: 5000, height: 5000, data: new Uint8ClampedArray(0) } as ImageData)).rejects.toThrow('20 megapixels');
});

// Regression: the actual public “test gemini” upload, scaled to 1440x1620 with
// the visible logo inset from the corner. The SDK's normal detector misses it.
it.each(['gemini-inset.webp', 'gemini-ajmir.webp'])('repairs %s and leaves every pixel outside its small region intact', async (fixture) => {
  const { readFile } = await import('node:fs/promises');
  const sharp = (await import('sharp')).default;
  const { locateInsetLogo, logoCorrelation, resizeLogoTemplate } = await import('../../../apps/admin/src/features/image-processing/gemini/locatedLogo');
  const bytes = await readFile(new URL(`./__fixtures__/${fixture}`, import.meta.url));
  const { data: decoded, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const input = { width: info.width, height: info.height, data: new Uint8ClampedArray(decoded) };
  const engine = await createWatermarkEngine(), template = await engine.getAlphaMap(96);
  const region = locateInsetLogo(input, template)!;
  expect(region).toMatchObject({ x: expect.any(Number), y: expect.any(Number) });
  expect(region.x).toBeGreaterThan(1180); expect(region.x).toBeLessThan(1240);
  expect(region.y).toBeGreaterThan(1270); expect(region.y).toBeLessThan(1330);
  const output = await cleanGeminiPixels(input as ImageData);
  expect(output && 'repaired' in output && output.repaired).toBe(true);
  expect(output?.width).toBe(input.width); expect(output?.height).toBe(input.height);
  expect(Math.abs(logoCorrelation(output!, resizeLogoTemplate(template, region.size), region.x, region.y, region.size, 24))).toBeLessThan(.35);
  const pad = Math.max(5, Math.round(region.size * .08));
  for (let y = 0; y < info.height; y++) {
    const start = y * info.width * 4, end = start + info.width * 4;
    if (y < region.y - pad || y >= region.y + region.size + pad) {
      expect(Buffer.from(output!.data.subarray(start, end)).equals(Buffer.from(input.data.subarray(start, end)))).toBe(true);
    } else {
      const left = start + (region.x - pad) * 4, right = start + (region.x + region.size + pad) * 4;
      expect(Buffer.from(output!.data.subarray(start, left)).equals(Buffer.from(input.data.subarray(start, left)))).toBe(true);
      expect(Buffer.from(output!.data.subarray(right, end)).equals(Buffer.from(input.data.subarray(right, end)))).toBe(true);
    }
  }
}, 30_000);

it.each(['smooth lighting', 'circle', 'texture'])('does not mistake %s for a Gemini symbol', async kind => {
  const { locateInsetLogo } = await import('../../../apps/admin/src/features/image-processing/gemini/locatedLogo');
  const width = 360, height = 405, data = new Uint8ClampedArray(width * height * 4);
  let seed = 17;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = kind === 'texture' ? (seed >>> 24) / 12 : 0;
    const circle = kind === 'circle' && Math.hypot(x - 303, y - 340) < 18 ? 20 : 0;
    const value = Math.round(130 + x * .1 + y * .03 + (x - 260) ** 2 * .0005 + noise + circle);
    const i = (y * width + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = Math.min(255, value); data[i + 3] = 255;
  }
  const engine = await createWatermarkEngine();
  expect(locateInsetLogo({ width, height, data }, await engine.getAlphaMap(96))).toBeNull();
});
