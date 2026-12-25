import assert from 'node:assert/strict';
import test from 'node:test';
import { readWaveBanner, writeWaveBannerToCopy } from './waveBanner.js';

const input = { enabled: true, title: 'Everything for your pooja', buttonLabel: 'Shop now', targetType: 'search', placement: 'welcome-gifts' };

test('saves and reads back without touching other copy', () => {
  const { copy } = writeWaveBannerToCopy({ 'other.key': 'x' }, input);
  assert.equal(copy['other.key'], 'x');
  const banner = readWaveBanner(copy);
  assert.equal(banner.enabled, true);
  assert.equal(banner.buttonLabel, 'Shop now');
});

test('refuses a button with nowhere to go, and shows nothing until saved', () => {
  assert.throws(() => writeWaveBannerToCopy({}, { ...input, targetType: 'category', targetId: '' }), /button/);
  assert.equal(readWaveBanner({}).enabled, false);
});
