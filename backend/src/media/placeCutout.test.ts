import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { isPlaced, placeCutout, PLACEMENT } from '../../../packages/server-media/placeCutout.cjs';

// A transparent canvas with one opaque product rectangle somewhere in it.
const cutout = (canvas: [number, number], product: [number, number], at: [number, number]) =>
  sharp({ create: { width: canvas[0], height: canvas[1], channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: { create: { width: product[0], height: product[1], channels: 4, background: { r: 30, g: 120, b: 200, alpha: 1 } } }, left: at[0], top: at[1] }])
    .png().toBuffer();

async function opaqueRows(image: Buffer) {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let top = -1, bottom = -1, left = info.width, right = -1;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    if (data[(y * info.width + x) * 4 + 3] === 0) continue;
    if (top < 0) top = y;
    bottom = y; left = Math.min(left, x); right = Math.max(right, x);
  }
  return { info, top, bottom, left, right };
}

describe('placeCutout', () => {
  it.each([
    ['tall item', [900, 1400], [200, 900], [350, 120]],
    ['wide item', [1600, 900], [1100, 260], [80, 500]],
    ['small item', [300, 300], [40, 60], [10, 15]],
  ] as const)('%s: centred both ways, lowest opaque row on the 90%% base line', async (_name, canvas, product, at) => {
    const placed = await placeCutout(sharp, await cutout([...canvas], [...product], [...at]));
    const { info, top, bottom, left, right } = await opaqueRows(placed!);
    expect(Math.max(info.width, info.height)).toBe(800);
    expect(Math.abs(bottom + 1 - Math.round(info.height * PLACEMENT.baseLine))).toBeLessThanOrEqual(1); // on the base line
    expect(Math.abs(top - (info.height - 1 - bottom))).toBeLessThanOrEqual(2); // centred vertically
    expect(Math.abs(left - (info.width - 1 - right))).toBeLessThanOrEqual(2); // centred horizontally
    expect(left).toBeGreaterThanOrEqual(Math.floor(info.width * PLACEMENT.padding) - 1); // side padding kept
  });

  it('keeps the product shape: a tall item makes a tall image, a wide item a wide one', async () => {
    const tall = await opaqueRows((await placeCutout(sharp, await cutout([900, 1400], [200, 900], [350, 120])))!);
    expect(tall.info.height).toBeGreaterThan(tall.info.width);
    const wide = await opaqueRows((await placeCutout(sharp, await cutout([1600, 900], [1100, 260], [80, 500])))!);
    expect(wide.info.width).toBeGreaterThan(wide.info.height);
  });

  it('returns null for an image with nothing opaque', async () => {
    const empty = await sharp({ create: { width: 50, height: 50, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
    expect(await placeCutout(sharp, empty)).toBeNull();
  });

  it('recognises an image it already placed, and not an unplaced one', async () => {
    const raw = await cutout([900, 1400], [200, 900], [350, 120]);
    expect(await isPlaced(sharp, raw)).toBe(false);
    expect(await isPlaced(sharp, (await placeCutout(sharp, raw))!)).toBe(true);
  });
});
