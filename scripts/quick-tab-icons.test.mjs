import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { exportQuickTabIcon } from './quick-tab-icons.mjs';
const require = createRequire(new URL('../apps/admin/package.json', import.meta.url));
const sharp = require('sharp');

test('normalizes different alpha bounds to a shared centred baseline without clipping', async () => {
  for (const [width, height] of [[180, 300], [400, 200]]) {
    const object = await sharp({ create: { width, height, channels: 4, background: '#309650' } }).png().toBuffer();
    const input = await sharp({ create: { width: 512, height: 512, channels: 4, background: '#00000000' } })
      .composite([{ input: object, top: 1, left: 10 }]).png().toBuffer();
    const { master, webp, quality } = await exportQuickTabIcon(input);
    const meta = await sharp(webp).metadata();
    assert.equal(meta.width, 132); assert.equal(meta.height, 132);
    assert.equal(meta.hasAlpha, true); assert.ok(webp.length < 10240); assert.equal(quality, 80);
    const { data } = await sharp(master).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let left = 512, right = 0, bottom = 0;
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) if (data[(y * 512 + x) * 4 + 3] > 3) {
      left = Math.min(left, x); right = Math.max(right, x); bottom = Math.max(bottom, y);
    }
    assert.equal(bottom, 470); assert.ok(Math.abs((left + right) / 2 - 255.5) <= 0.5);
    assert.ok(left >= 41 && right <= 471);
  }
});
test('rejects opaque or incorrect-size masters rather than silently cropping photographs', async () => {
  for (const size of [256, 512]) {
    const input = await sharp({ create: { width: size, height: size, channels: 3, background: '#ffffff' } }).png().toBuffer();
    await assert.rejects(exportQuickTabIcon(input), /transparent 512/);
  }
});
