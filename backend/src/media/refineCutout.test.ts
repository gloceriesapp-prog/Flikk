import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { refineCutout } from '../../../packages/server-media/refineCutout.cjs';
import { frameProductCard } from '../../../packages/server-media/productCardFrame.cjs';

type RGB = [number, number, number];
type Box = [number, number, number, number]; // left, top, right, bottom
const SIZE = 400;
const PAPER: RGB = [235, 235, 232];
const GREEN: RGB = [60, 130, 30];
const inBox = (x: number, y: number, [l, t, r, b]: Box) => x >= l && x < r && y >= t && y < b;

// The photo and the rembg-style cut-out of it. `keep` is what rembg kept,
// `shown` what the camera saw there.
async function scene(keep: (x: number, y: number) => number, shown: (x: number, y: number) => RGB, size = SIZE) {
  const photo = Buffer.alloc(size * size * 3), cut = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const p = y * size + x, colour = shown(x, y), alpha = keep(x, y);
    photo.set(colour, p * 3);
    if (alpha) cut.set([...colour, alpha], p * 4);
  }
  const png = (data: Buffer, channels: 3 | 4) => sharp(data, { raw: { width: size, height: size, channels } }).png().toBuffer();
  return { original: await png(photo, 3), cutout: await png(cut, 4) };
}
const solid = (...boxes: Box[]) => (x: number, y: number) => (boxes.some(box => inBox(x, y, box)) ? 255 : 0);
const paint = (colour: RGB, ...boxes: Box[]) => (x: number, y: number) => (boxes.some(box => inBox(x, y, box)) ? colour : PAPER);
async function refined(input: { original: Buffer; cutout: Buffer }) {
  const out = await refineCutout(sharp, input.original, input.cutout);
  if (!out) return null;
  const { data, info } = await sharp(out).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, at: (x: number, y: number) => [...data.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 4)] };
}
const BODY: Box = [100, 100, 300, 300];

describe('refineCutout', () => {
  it('takes a pale halo off and repaints the edge', async () => {
    const out = (await refined(await scene(solid([97, 97, 303, 303]), paint(GREEN, BODY))))!;
    expect(out.at(97, 200)[3]).toBeLessThan(40);
    const [r, g, b] = out.at(99, 200);
    expect(Math.abs(r! - GREEN[0]) + Math.abs(g! - GREEN[1]) + Math.abs(b! - GREEN[2])).toBeLessThan(12);
    expect(out.at(200, 200)).toEqual([...GREEN, 255]);
  });

  it('clears old background trapped in a narrow gap', async () => {
    const left: Box = [100, 100, 195, 300], right: Box = [205, 100, 300, 300];
    // rembg kept the whole block, gap included.
    const out = (await refined(await scene(solid([100, 100, 300, 300]), paint(GREEN, left, right))))!;
    expect(out.at(200, 200)[3]).toBeLessThan(20);
    expect(out.at(150, 200)[3]).toBe(255);
  });

  it('clears a gap closed on all sides', async () => {
    const hole: Box = [192, 150, 204, 250];
    const shown = (x: number, y: number) => (inBox(x, y, hole) || !inBox(x, y, BODY) ? PAPER : GREEN);
    const out = (await refined(await scene(solid(BODY), shown)))!;
    expect(out.at(198, 200)[3]).toBeLessThan(20);
    expect(out.at(150, 200)[3]).toBe(255);
  });

  it('keeps a soft highlight on the product', async () => {
    const shown = (x: number, y: number): RGB => {
      if (!inBox(x, y, BODY)) return PAPER;
      const glow = Math.max(0, 1 - Math.hypot(x - 200, y - 200) / 40);
      return GREEN.map((v, i) => Math.round(v + (PAPER[i]! - v) * glow)) as RGB;
    };
    const out = (await refined(await scene(solid(BODY), shown)))!;
    expect(out.at(200, 200)[3]).toBe(255);
  });

  it('keeps a white product on a white background whole', async () => {
    const out = (await refined(await scene(solid(BODY), () => PAPER)))!;
    expect(out.at(200, 200)[3]).toBe(255);
    expect(out.at(110, 110)[3]).toBe(255);
  });

  it('drops specks and grey patches but keeps every real piece', async () => {
    const pieces: Box[] = [[60, 60, 180, 180], [220, 60, 340, 180], [60, 240, 120, 300]];
    const speck: Box = [350, 350, 353, 353], patch: Box = [200, 260, 260, 320];
    const keep = (x: number, y: number) => (inBox(x, y, patch) ? 90 : solid(...pieces, speck)(x, y));
    const out = (await refined(await scene(keep, paint(GREEN, ...pieces, speck))))!;
    for (const [x, y] of [[120, 120], [280, 120], [90, 270]] as const) expect(out.at(x, y)[3]).toBe(255);
    expect(out.at(351, 351)[3]).toBe(0);
    expect(out.at(230, 290)[3]).toBe(0);
  });

  it('gives up when it would remove too much of the product', async () => {
    const lines: Box[] = Array.from({ length: 20 }, (_, i) => [100, 100 + i * 10, 300, 103 + i * 10] as Box);
    expect(await refined(await scene(solid(...lines), paint(GREEN, ...lines), 800))).toBeNull();
  });

  it('never enlarges a small photo', async () => {
    const out = (await refined(await scene(solid([20, 20, 80, 80]), paint(GREEN, [20, 20, 80, 80]), 100)))!;
    expect(out.width).toBe(100);
  });

  it('lets the card enlarge a small product at most 2x when asked', async () => {
    const { cutout } = await scene(solid([20, 20, 80, 80]), paint(GREEN, [20, 20, 80, 80]), 100);
    const card = (await frameProductCard(sharp, cutout, { maxScale: 2 }))!;
    const { info } = await sharp(card).trim().toBuffer({ resolveWithObject: true });
    expect(info.width).toBeLessThanOrEqual(122);
  });
});
