import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { hasTransparency } from '../../../packages/server-media/alpha.cjs';

const webp = (background: { r: number; g: number; b: number; alpha?: number }, channels: 3 | 4) =>
  sharp({ create: { width: 40, height: 40, channels, background } }).webp({ alphaQuality: 100, lossless: true }).toBuffer();

describe('hasTransparency', () => {
  it('is true for a cut-out: product on a see-through background', async () => {
    const canvas = await sharp({ create: { width: 40, height: 40, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: { create: { width: 20, height: 20, channels: 4, background: { r: 200, g: 30, b: 30, alpha: 1 } } }, left: 10, top: 10 }])
      .webp({ lossless: true }).toBuffer();
    expect(await hasTransparency(sharp, canvas)).toBe(true);
  });

  it('is false for an opaque photo, even when it carries an alpha channel', async () => {
    expect(await hasTransparency(sharp, await webp({ r: 250, g: 250, b: 250 }, 3))).toBe(false);
    expect(await hasTransparency(sharp, await webp({ r: 250, g: 250, b: 250, alpha: 1 }, 4))).toBe(false);
  });

  it('is false for bytes that are not an image', async () => {
    expect(await hasTransparency(sharp, Buffer.from('not an image'))).toBe(false);
  });
});
