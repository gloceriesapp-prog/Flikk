import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BackgroundRemovalPanel } from '../../components/inventory/BackgroundRemovalPanel';
import { AFTER_CUTOUT_QUESTION, NO_ALPHA_NOTE, ProductShadowPanel } from '../../components/inventory/ProductShadowPanel';

const photo = 'https://images.example.com/products/a.webp';
const noop = () => {};
const background = (props: { imageHasAlpha: boolean; originalImageUrl?: string }) =>
  renderToStaticMarkup(createElement(BackgroundRemovalPanel, { productId: 'p1', imageUrl: photo, onImageChange: noop, ...props }));
const shadow = (props: { imageHasAlpha: boolean; shadowEnabled: boolean; askAfterCutout: boolean }) =>
  renderToStaticMarkup(createElement(ProductShadowPanel, { productId: 'p1', imageUrl: photo, onShadowChange: noop, onAnswered: noop, ...props }));

test('background panel is about the background only: no shadow drawn, no shadow controls', () => {
  for (const imageHasAlpha of [false, true]) {
    const markup = background({ imageHasAlpha, originalImageUrl: imageHasAlpha ? photo : undefined });
    assert.doesNotMatch(markup, /<ellipse/);
    assert.doesNotMatch(markup, /Shadow/);
  }
});

test('background panel says what the photo is and offers the right action', () => {
  const original = background({ imageHasAlpha: false });
  assert.match(original, /Original photo, background kept/);
  assert.match(original, /Remove background/);
  const removed = background({ imageHasAlpha: true, originalImageUrl: photo });
  assert.match(removed, /Background removed/);
  assert.match(removed, /Restore original photo/);
  assert.doesNotMatch(removed, />Remove background</);
  assert.match(removed, /Clean edges/);
  assert.doesNotMatch(original, /Clean edges/);
});

test('the shadow choice works before the background is removed; it just does not draw yet', () => {
  const markup = shadow({ imageHasAlpha: false, shadowEnabled: true, askAfterCutout: false });
  assert.match(markup, /it will show once this photo has a transparent background/);
  assert.ok(markup.includes(NO_ALPHA_NOTE));
  assert.equal((markup.match(/disabled=""/g) ?? []).length, 1, 'only the already-chosen On is inactive; Off can be clicked');
  assert.doesNotMatch(markup, /<ellipse/);
  assert.match(shadow({ imageHasAlpha: false, shadowEnabled: false, askAfterCutout: false }), /Off: no shadow for this product/);
});

test('right after a cut-out it asks once whether to keep the shadow', () => {
  assert.match(shadow({ imageHasAlpha: true, shadowEnabled: true, askAfterCutout: true }), new RegExp(AFTER_CUTOUT_QUESTION));
  assert.doesNotMatch(shadow({ imageHasAlpha: true, shadowEnabled: true, askAfterCutout: false }), new RegExp(AFTER_CUTOUT_QUESTION));
});

test('a cut-out with the shadow on previews it; off previews none', () => {
  assert.match(shadow({ imageHasAlpha: true, shadowEnabled: true, askAfterCutout: false }), /<ellipse/);
  assert.doesNotMatch(shadow({ imageHasAlpha: true, shadowEnabled: false, askAfterCutout: false }), /<ellipse/);
});
