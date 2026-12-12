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

const baseLine = Math.round(PLACEMENT.size * PLACEMENT.baseLine); // 720

describe('placeCutout', () => {
  it.each([
    ['tall item', [900, 1400], [200, 900], [350, 120]],
    ['wide item', [1600, 900], [1100, 260], [80, 500]],
    ['small item', [300, 300], [40, 60], [10, 15]],
  ] as const)('%s: square canvas, lowest opaque row on the 90%% base line, padding kept', async (_name, canvas, product, at) => {
    const placed = await placeCutout(sharp, await cutout([...canvas], [...product], [...at]));
    const { info, top, bottom, left, right } = await opaqueRows(placed!);
    expect([info.width, info.height]).toEqual([800, 800]);
    expect(Math.abs(bottom + 1 - baseLine)).toBeLessThanOrEqual(1); // ends on the base line (±1px)
    const pad = PLACEMENT.size * PLACEMENT.padding; // 64
    expect(top).toBeGreaterThanOrEqual(pad - 1);
    expect(left).toBeGreaterThanOrEqual(pad - 1);
    expect(right).toBeLessThanOrEqual(PLACEMENT.size - pad);
    expect(Math.abs((left + right + 1) / 2 - 400)).toBeLessThanOrEqual(1); // centred
  });

  it('touches the padding on its limiting side', async () => {
    const tall = await opaqueRows((await placeCutout(sharp, await cutout([900, 1400], [200, 900], [350, 120])))!);
    expect(Math.abs(tall.top - 64)).toBeLessThanOrEqual(1);
    const wide = await opaqueRows((await placeCutout(sharp, await cutout([1600, 900], [1100, 260], [80, 500])))!);
    expect([Math.abs(wide.left - 64) <= 1, Math.abs(wide.right + 1 - 736) <= 1]).toEqual([true, true]);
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
