import { expect, it } from 'vitest';
import sharp from 'sharp';
import { frameProductCard } from '../../../packages/server-media/productCardFrame.cjs';
it.each([[90, 330], [400, 80]])('centres an off-centre %s×%s manual cutout in a transparent 1000×1250 frame', async (width, height) => {
  const input = await sharp({ create: { width: 800, height: 800, channels: 4, background: '#00000000' } })
    .composite([{ input: { create: { width, height, channels: 4, background: '#ff0000ff' } }, left: 300, top: 60 }]).png().toBuffer();
  const output = (await frameProductCard(sharp, input))!;
  const { data, info } = await sharp(output).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  expect([info.width, info.height]).toEqual([1000, 1250]);
  let left = info.width, right = 0, top = info.height, bottom = 0;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    if (data[(y * info.width + x) * 4 + 3]! < 128) continue;
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  expect(Math.abs(left - (info.width - right - 1))).toBeLessThanOrEqual(2);
  expect(Math.abs(top - (info.height - bottom - 1))).toBeLessThanOrEqual(2);
  expect(right - left + 1).toBeLessThanOrEqual(880); expect(bottom - top + 1).toBeLessThanOrEqual(1100);
  expect(data[3]).toBe(0);
});
it('rejects an empty cutout instead of replacing the product with an empty canvas', async () => {
  const empty = await sharp({ create: { width: 100, height: 100, channels: 4, background: '#00000000' } }).png().toBuffer();
  expect(await frameProductCard(sharp, empty)).toBeNull();
});
