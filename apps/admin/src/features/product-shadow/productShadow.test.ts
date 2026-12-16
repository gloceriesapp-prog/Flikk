import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import sharp from 'sharp';
import { ProductImagePreview } from '../../components/inventory/ProductImagePreview';
import { productShadowLayers, showProductShadow, APP_IMAGE_SIZES } from '../../lib/productShadow';
import { isOwnProductImage } from '../../lib/ownImageUrl';
import { placeCutout } from '../../../../../packages/server-media/placeCutout.cjs';
import { bulkRemoveBackground, makeCutout, setGlobalShadows, setProductImage, setProductShadow } from './client';

const BASE = 'https://images.example.com';
const photo = (name: string) => `${BASE}/products/${name}.webp`;
const preview = (showShadow: boolean) => renderToStaticMarkup(createElement(ProductImagePreview, { src: photo('a'), ...APP_IMAGE_SIZES.card, showShadow }));

// A fake fetch that records every call and answers from a table.
function fakeFetch(answer: (url: string, body: Record<string, unknown>) => { status?: number; json: unknown }) {
  const calls: { url: string; method?: string; body: Record<string, unknown> }[] = [];
  const fetcher = (async (url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));
    calls.push({ url, method: init?.method, body });
    const reply = answer(url, body);
    return new Response(JSON.stringify(reply.json), { status: reply.status ?? 200 });
  }) as unknown as typeof fetch;
  return { calls, fetcher };
}

test('preview draws the shadow only when all three flags allow it', () => {
  assert.match(preview(showProductShadow(true, { imageHasAlpha: true, shadowEnabled: true })), /data-testid="preview-shadow"/);
  for (const flags of [[false, true, true], [true, false, true], [true, true, false]] as const) {
    const markup = preview(showProductShadow(flags[0], { imageHasAlpha: flags[1], shadowEnabled: flags[2] }));
    assert.doesNotMatch(markup, /data-testid="preview-shadow"/);
  }
});

test('preview shadow is the photo silhouette with the same spec as the app', () => {
  const { blurRadius, layers } = productShadowLayers(APP_IMAGE_SIZES.card.width, APP_IMAGE_SIZES.card.height);
  const markup = preview(true);
  assert.equal(markup.match(/data-layer=/g)?.length, layers.length);
  assert.ok(markup.includes(`brightness(0) blur(${blurRadius / 2}px)`));
  for (const layer of layers) assert.ok(markup.includes(`translate(${layer.translateX}px, ${layer.translateY}px)`), `layer ${layer.name}`);
});

test('toggles call the right API', async () => {
  const { calls, fetcher } = fakeFetch(url => ({ json: url.includes('shadows') ? { enabled: false, updatedAt: null } : { updated: ['p1'] } }));
  await setProductShadow(['p1', 'p2'], false, fetcher);
  await setGlobalShadows(false, fetcher);
  assert.deepEqual(calls, [
    { url: '/api/products/shadow', method: 'PATCH', body: { ids: ['p1', 'p2'], enabled: false } },
    { url: '/api/product-shadows', method: 'PUT', body: { enabled: false } },
  ]);
});

test('use cutout keeps the old photo so it can be switched back', async () => {
  const { calls, fetcher } = fakeFetch(() => ({ json: { url: photo('cut'), imageUrl: photo('cut'), imageHasAlpha: true, originalImageUrl: photo('a') } }));
  await makeCutout(photo('a'), fetcher);
  await setProductImage('p1', photo('cut'), photo('a'), fetcher);
  assert.deepEqual(calls.map(c => [c.url, c.method, c.body]), [
    ['/api/product-images/cutout', 'POST', { sourceUrl: photo('a') }],
    ['/api/products/p1/image', 'PATCH', { imageUrl: photo('cut'), originalImageUrl: photo('a') }],
  ]);
});

test('bulk remove background reports every product and only changes the ones that worked', async () => {
  const { calls, fetcher } = fakeFetch((url, body) => {
    if (url.endsWith('/cutout')) return body.sourceUrl === photo('b') ? { status: 502, json: { error: 'Background removal failed.' } } : { json: { url: photo('a-cut') } };
    return { json: { imageUrl: photo('a-cut'), imageHasAlpha: true, originalImageUrl: photo('a') } };
  });
  const progress: number[] = [];
  const results = await bulkRemoveBackground([
    { id: 'a', imageUrl: photo('a') }, { id: 'b', imageUrl: photo('b') }, { id: 'c' },
  ], done => progress.push(done), fetcher);
  assert.deepEqual(results.map(r => [r.id, r.ok, r.error]), [['a', true, undefined], ['b', false, 'Background removal failed.'], ['c', false, 'No photo.']]);
  assert.deepEqual(progress, [1, 2, 3]);
  assert.equal(calls.filter(c => c.url.includes('/image')).length, 1, 'only the successful cut-out is saved');
});

test('cut-out route only accepts photos from our own image store', () => {
  assert.ok(isOwnProductImage(photo('abc-r'), BASE));
  for (const url of ['https://evil.example/products/a.webp', `${BASE}/stores/a.webp`, `${BASE}/products/../x.webp`, `${BASE}/products/a.png`, ''])
    assert.equal(isOwnProductImage(url, BASE), false, url);
  assert.equal(isOwnProductImage(photo('a'), ''), false);
});

test('a cut-out is placed centred both ways and transparent, standing on the shadow base line', async () => {
  const cutout = await sharp({ create: { width: 600, height: 600, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: { create: { width: 200, height: 300, channels: 4, background: { r: 30, g: 120, b: 200, alpha: 1 } } }, left: 50, top: 100 }])
    .png().toBuffer();
  const placed = await placeCutout(sharp, cutout);
  const { data, info } = await sharp(placed!).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.equal(Math.max(info.width, info.height), 800);
  const alpha = (x: number, y: number) => data[(y * info.width + x) * 4 + 3];
  const mid = Math.floor(info.width / 2);
  assert.equal(alpha(0, 0), 0, 'corner is see-through');
  assert.equal(alpha(mid, 719), 255, 'product reaches the base line (90%)');
  assert.equal(alpha(mid, 721), 0, 'nothing below the base line');
  assert.equal(alpha(mid, 79), 0, 'top padding (10%) kept');
  assert.equal(alpha(mid, 81), 255, 'product starts right after it: centred vertically');
});
