import assert from 'node:assert/strict';
import test from 'node:test';
import { readWaveBanner, writeWaveBannerToCopy } from './waveBanner.js';

const input = { enabled: true, imageUrl: 'https://images.example.com/wave.png', width: 1200, height: 400, placement: 'welcome-gifts' };

test('saves and reads back without touching other copy', () => {
  const { copy } = writeWaveBannerToCopy({ 'other.key': 'x' }, input);
  assert.equal(copy['other.key'], 'x');
  const banner = readWaveBanner(copy);
  assert.equal(banner.enabled, true);
  assert.equal(banner.imageUrl, input.imageUrl);
});

test('refuses a banner with no usable picture, and shows nothing until saved', () => {
  assert.throws(() => writeWaveBannerToCopy({}, { ...input, imageUrl: '' }), /picture/);
  assert.throws(() => writeWaveBannerToCopy({}, { ...input, imageUrl: 'http://images.example.com/wave.png' }), /https/);
  assert.equal(readWaveBanner({}).enabled, false);
});
