import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { decodeImage, normalizeImage, toProductWebp } from './image.js';
it('rejects oversized, non-canonical and malformed encoded images', () => {
  for (const input of [undefined, '', 'data:image/jpeg;base64,abcd', '%%%%', 'abcd\n', 'a'.repeat(6*1024*1024)]) expect(() => decodeImage(input)).toThrow();
  expect(decodeImage(Buffer.from('test').toString('base64')).toString()).toBe('test');
});
it('rejects invalid image payloads and strips metadata while normalizing', async () => {
  await expect(normalizeImage(Buffer.from('<svg></svg>'),'webp')).rejects.toMatchObject({code:'INVALID_IMAGE'});
  const image=await sharp({create:{width:1000,height:500,channels:3,background:'#ffffff'}}).jpeg().toBuffer();
  const output=await normalizeImage(image,'webp');const meta=await sharp(output).metadata();
  expect(meta.format).toBe('webp');expect(meta.width).toBe(800);expect(meta.exif).toBeUndefined();
});

describe('toProductWebp', () => {
  const png = (alpha: number) => sharp({ create: { width: 300, height: 500, channels: 4, background: { r: 0, g: 0, b: 0, alpha } } })
    .composite([{ input: { create: { width: 100, height: 200, channels: 4, background: { r: 200, g: 50, b: 50, alpha: 1 } } }, left: 100, top: 150 }])
    .png().toBuffer();

  it('re-places a cut-out: centred, longer side 800, transparent', async () => {
    const meta = await sharp(await toProductWebp(await png(0))).metadata();
    expect([Math.max(meta.width!, meta.height!), meta.hasAlpha]).toEqual([800, true]);
  });

  it('leaves an opaque photo as the plain WebP', async () => {
    const meta = await sharp(await toProductWebp(await png(1))).metadata();
    expect([meta.width, meta.height]).toEqual([300, 500]);
  });
});
