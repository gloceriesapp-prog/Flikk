import assert from 'node:assert/strict';
import test from 'node:test';
import { readWaveBanner, writeWaveBannerToCopy } from './waveBanner.js';

const input = { enabled: true, imageUrl: 'https://img.test/wave.webp', width: 1080, height: 400, placement: 'welcome-gifts' };

test('saves the picture and its size, and drops the older text settings', () => {
  const { copy } = writeWaveBannerToCopy({ 'other.key': 'x', 'home.waveBanner.title': 'Old', 'home.waveBanner.bgFrom': '#000000' }, input);
  assert.equal(copy['other.key'], 'x');
  assert.equal(copy['home.waveBanner.title'], undefined);
  assert.equal(copy['home.waveBanner.bgFrom'], undefined);
  assert.deepEqual(readWaveBanner(copy), input);
});

test('refuses a small or very tall picture, or showing nothing', () => {
  assert.throws(() => writeWaveBannerToCopy({}, { ...input, width: 600 }), /720/);
  assert.throws(() => writeWaveBannerToCopy({}, { ...input, height: 2161 }), /tall/);
  assert.throws(() => writeWaveBannerToCopy({}, { ...input, imageUrl: '' }), /picture first/);
  assert.equal(readWaveBanner({}).enabled, false);
  assert.equal(readWaveBanner({ 'home.waveBanner.enabled': 'true', 'home.waveBanner.title': 'Old' }).enabled, false);
});

test('removing the picture clears the banner', () => {
  const saved = writeWaveBannerToCopy({}, input).copy;
  assert.deepEqual(writeWaveBannerToCopy(saved, { ...input, enabled: false, imageUrl: '' }).copy, {});
});
