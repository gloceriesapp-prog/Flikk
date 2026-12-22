import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { cleanBandedPhoto, fitProductImage, PRODUCT_IMAGE_HEIGHT, PRODUCT_IMAGE_WIDTH } from './productImage';

// A 400×200 red "product" in the middle of a wide white photo.
const photo = () => sharp({ create: { width: 1600, height: 900, channels: 3, background: '#ffffff' } })
  .composite([{ input: { create: { width: 400, height: 200, channels: 3, background: '#ff0000' } }, left: 600, top: 350 }])
  .jpeg().toBuffer();

test('product photo becomes a 800×1040 card with the product centred and whole', async () => {
  const out = await fitProductImage(await photo());
  const meta = await sharp(out).metadata();
  assert.equal(meta.format, 'webp');
  assert.deepEqual([meta.width, meta.height], [PRODUCT_IMAGE_WIDTH, PRODUCT_IMAGE_HEIGHT]);
  const { data, info } = await sharp(out).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = (x: number, y: number) => [...data.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 4)];
  assert.equal(px(5, 5)[3], 0, 'aspect-ratio gaps stay transparent instead of getting a custom colour');
  assert.ok(px(360, 405)[0] > 200 && px(360, 405)[1] < 60, 'product sits in the centre');
  // Trimmed then fitted: the 2:1 product fills the width with no added margin.
  assert.ok(px(60, 405)[0] > 200 && px(60, 405)[1] < 60);
});

test('transparent and plain images still come out 800×1040', async () => {
  for (const input of [
    await sharp({ create: { width: 300, height: 300, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer(),
    await sharp({ create: { width: 50, height: 50, channels: 3, background: '#00ff00' } }).png().toBuffer(),
  ]) {
    const meta = await sharp(await fitProductImage(input)).metadata();
    assert.deepEqual([meta.width, meta.height], [PRODUCT_IMAGE_WIDTH, PRODUCT_IMAGE_HEIGHT]);
  }
});

test('prepared 800x1040 Canva artwork keeps its edge-to-edge composition', async () => {
  for (const scale of [1, 2]) {
    const width = 800 * scale;
    const height = 1040 * scale;
    // A deliberately white frame and a red panel touching the left edge.
    // The old trim/fit/composite path moved that panel in by a 5% margin.
    const input = await sharp({ create: { width, height, channels: 3, background: '#ffffff' } })
      .composite([{ input: { create: { width: 360 * scale, height: 300 * scale, channels: 3, background: '#ff0000' } }, left: 0, top: 200 * scale }])
      .png().toBuffer();
    const output = await fitProductImage(input);
    const { data, info } = await sharp(output).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height], [800, 1040]);
    const panel = (300 * info.width + 5) * 3;
    assert.ok(data[panel] > 220 && data[panel + 1] < 35, 'artwork still touches the left edge');
    const margin = (100 * info.width + 360) * 3;
    assert.ok(data[margin] > 240 && data[margin + 1] > 240, 'designed whitespace is preserved');
  }
});

test('EXIF-rotated prepared artwork retains the displayed portrait ratio', async () => {
  const input = await sharp({ create: { width: 1040, height: 800, channels: 3, background: '#ff0000' } })
    .withMetadata({ orientation: 6 }).jpeg().toBuffer();
  const output = await fitProductImage(input);
  const { data, info } = await sharp(output).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height], [800, 1040]);
  assert.ok(data[0] > 220 && data[1] < 35);
});

// A near card-shaped scene photo padded to 800x1040 with a solid olive band
// (what an older upload step saved).
const bandedSquarePhoto = async () => {
  const scene = await sharp({ create: { width: 720, height: 900, channels: 3, background: '#d9d4c7' } })
    .composite([{ input: { create: { width: 200, height: 300, channels: 3, background: '#2045c8' } }, left: 260, top: 300 }])
    .png().toBuffer();
  return sharp({ create: { width: 800, height: 1040, channels: 3, background: '#3f402e' } })
    .composite([{ input: scene, left: 40, top: 70 }]).png().toBuffer();
};
const olive = (p: number[]) => Math.abs(p[0] - 0x3f) < 20 && Math.abs(p[1] - 0x40) < 20 && Math.abs(p[2] - 0x2e) < 20;

test('a near card-shaped photo fills the card edge to edge, no band', async () => {
  const out = await fitProductImage(await bandedSquarePhoto(), { removeBand: true });
  const { data, info } = await sharp(out).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height], [800, 1040]);
  const px = (x: number, y: number) => [...data.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 4)];
  for (const [x, y] of [[2, 2], [797, 2], [2, 1037], [797, 1037], [400, 3], [3, 520]]) {
    assert.ok(!olive(px(x, y)), `no band at ${x},${y}`);
    assert.equal(px(x, y)[3], 255, `opaque photo at ${x},${y}`);
  }
  assert.ok(px(400, 520)[2] > 150, 'product still in the centre');
});

test('without removeBand a 800x1040 file is still left exactly as designed', async () => {
  const out = await fitProductImage(await bandedSquarePhoto());
  const { data } = await sharp(out).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.ok(olive([data[0], data[1], data[2]]), 'prepared artwork untouched');
});

// A square photo is 30% off the 10:13 card: shown whole, never cropped by a quarter.
test('a square scene photo is shown whole with clear space above and below', async () => {
  // A smooth colour gradient: no plain edge to trim, like a real photo.
  const size = 1000;
  const pixels = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 3;
    pixels[i] = Math.round((x / size) * 255); pixels[i + 1] = Math.round((y / size) * 255); pixels[i + 2] = 128;
  }
  const input = await sharp(pixels, { raw: { width: size, height: size, channels: 3 } }).jpeg().toBuffer();
  const { data, info } = await sharp(await fitProductImage(input)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height], [800, 1040]);
  const alpha = (x: number, y: number) => data[(y * info.width + x) * 4 + 3];
  assert.equal(alpha(0, 0), 0, 'clear space above the photo');
  assert.equal(alpha(0, 520), 255, 'photo reaches both sides');
});

test('a product on a plain background is never cropped', async () => {
  // A 300x400 box on white: near card shape, but it must be shown whole.
  const input = await sharp({ create: { width: 1000, height: 1000, channels: 3, background: '#ffffff' } })
    .composite([{ input: { create: { width: 300, height: 400, channels: 3, background: '#aa2222' } }, left: 350, top: 300 }])
    .jpeg().toBuffer();
  const { data, info } = await sharp(await fitProductImage(input)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = (x: number, y: number) => [...data.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 4)];
  // A 3:4 box is taller than the card, so it is shown whole with side gaps.
  assert.equal(px(2, 405)[3], 0, 'side gap stays transparent: box shown whole, not cropped');
  assert.ok(px(360, 2)[0] > 150 && px(360, 2)[3] === 255, 'box top is kept, not cropped off');
});

test('clean-up: a banded scene is fixed; a photo without a band, or a coloured studio background, is left alone', async () => {
  assert.ok(await cleanBandedPhoto(await bandedSquarePhoto()), 'banded scene photo is cleaned');
  const studio = await sharp({ create: { width: 800, height: 1040, channels: 3, background: '#d72018' } })
    .composite([{ input: { create: { width: 160, height: 520, channels: 3, background: '#3a1a10' } }, left: 280, top: 150 }]).png().toBuffer();
  assert.equal(await cleanBandedPhoto(studio), null, 'red studio background is kept');
  const size = 800;
  const px = Buffer.alloc(size * 1040 * 3);
  for (let i = 0; i < px.length; i++) px[i] = (i * 7) % 251;
  assert.equal(await cleanBandedPhoto(await sharp(px, { raw: { width: size, height: 1040, channels: 3 } }).png().toBuffer()), null, 'no band, no change');
});

test('clean-up: a frame close to the photo colour (Dabur-style) is still removed', async () => {
  // Light-yellow scene inside an orange frame of 36px / 40px.
  const scene = await sharp({ create: { width: 648, height: 730, channels: 3, background: '#fac864' } })
    .composite([{ input: { create: { width: 260, height: 420, channels: 3, background: '#c0501a' } }, left: 194, top: 150 }]).png().toBuffer();
  const framed = await sharp({ create: { width: 800, height: 1040, channels: 3, background: '#fbba4e' } })
    .composite([{ input: scene, left: 36, top: 40 }]).png().toBuffer();
  const out = await cleanBandedPhoto(framed);
  assert.ok(out, 'framed photo is cleaned');
  const { data, info } = await sharp(out!).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = (x: number, y: number) => [...data.subarray((y * info.width + x) * 3, (y * info.width + x) * 3 + 3)];
  for (const [x, y] of [[3, 3], [716, 806], [3, 405]]) {
    const p = px(x, y);
    assert.ok(Math.abs(p[1] - 0xc8) < 20, `scene colour, not the frame, at ${x},${y}: ${p}`);
  }
});
