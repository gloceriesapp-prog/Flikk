import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { cleanEdges } from '../../../packages/server-media/cleanEdges.cjs';

type RGB = [number, number, number];
const GREEN: RGB = [60, 130, 30];
const SIZE = 400;

// A square product on a clear ground, with a blocky ring of `rim` around it.
async function cutout(product: RGB, rim: RGB | null) {
  const data = Buffer.alloc(SIZE * SIZE * 4);
  const paint = (x: number, y: number, c: RGB) => data.set([...c, 255], (y * SIZE + x) * 4);
  for (let y = 100; y < 300; y++) for (let x = 100; x < 300; x++) paint(x, y, product);
  if (rim) for (let y = 96; y < 304; y++) for (let x = 96; x < 304; x++) {
    const outside = x < 100 || x >= 300 || y < 100 || y >= 300;
    // Steps: every other 8px block reaches further out, like the fault.
    const thickness = ((x >> 3) + (y >> 3)) % 2 ? 4 : 2;
    if (outside && x >= 100 - thickness && x < 300 + thickness && y >= 100 - thickness && y < 300 + thickness) paint(x, y, rim);
  }
  return sharp(data, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toBuffer();
}

const pixel = async (image: Buffer, x: number, y: number) => {
  const data = await sharp(image).ensureAlpha().raw().toBuffer();
  return [...data.subarray((y * SIZE + x) * 4, (y * SIZE + x) * 4 + 4)];
};

describe('cleanEdges', () => {
  it.each([['grey', [40, 40, 42]], ['blue', [30, 80, 220]], ['white', [245, 245, 245]]] as [string, RGB][])(
    'takes a %s rim off and keeps the product', async (_name, rim) => {
      const out = (await cleanEdges(sharp, await cutout(GREEN, rim)))!;
      expect(out).not.toBeNull();
      for (let x = 96; x < 99; x++) expect((await pixel(out, x, 200))[3]).toBeLessThan(20);
      expect((await pixel(out, 103, 200))[3]).toBeGreaterThan(235);
      const [r, g, b, a] = await pixel(out, 200, 200);
      expect(Math.abs(r! - GREEN[0]) + Math.abs(g! - GREEN[1]) + Math.abs(b! - GREEN[2])).toBeLessThan(15);
      expect(a).toBe(255);
    });

  it('leaves a clean cut-out alone', async () => {
    expect(await cleanEdges(sharp, await cutout(GREEN, null))).toBeNull();
  });

  it.each([['white', [240, 240, 240]], ['black', [20, 20, 20]]] as [string, RGB][])('leaves a %s product alone', async (_name, body) => {
    expect(await cleanEdges(sharp, await cutout(body, null))).toBeNull();
  });

  it('leaves a wide border that is part of the packet', async () => {
    const data = Buffer.alloc(SIZE * SIZE * 4);
    for (let y = 100; y < 300; y++) for (let x = 100; x < 300; x++) {
      const border = x < 120 || x >= 280 || y < 120 || y >= 280;
      data.set([...(border ? [30, 80, 220] : GREEN), 255], (y * SIZE + x) * 4);
    }
    const packet = await sharp(data, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toBuffer();
    expect(await cleanEdges(sharp, packet)).toBeNull();
  });
});
