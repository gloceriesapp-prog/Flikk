import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyPageOrder, readPageLayout, writePageLayoutToCopy } from './pageLayout.js';

const items = ['quick-category-header-banner', 'a', 'b', 'tabs', 'shelf', 'c', 'footer-space']
  .map((key) => (key === 'shelf' ? { key, block: 'tabs' } : { key }));
const keys = (layout) => applyPageOrder(items, layout).map((item) => item.key);

test('nothing saved leaves the page as it was', () => {
  assert.equal(applyPageOrder(items, null), items);
  assert.equal(readPageLayout({}, 'x'), null);
});

test('orders blocks, keeps a group together, header first and space last', () => {
  assert.deepEqual(keys({ order: ['c', 'tabs', 'a', 'b', 'quick-category-header-banner'], hidden: [] }),
    ['quick-category-header-banner', 'c', 'tabs', 'shelf', 'a', 'b', 'footer-space']);
});

test('hides blocks and keeps a new block after the one it followed', () => {
  assert.deepEqual(keys({ order: ['b', 'a', 'gone'], hidden: ['tabs'] }), ['quick-category-header-banner', 'b', 'c', 'a', 'footer-space']);
});

test('saves one page without touching other copy, and an empty layout clears it', () => {
  const copy = writePageLayoutToCopy({ keep: 'x' }, 'tab-1', { order: ['a'], hidden: [] });
  assert.deepEqual(readPageLayout(copy, 'tab-1'), { order: ['a'], hidden: [] });
  assert.deepEqual(writePageLayoutToCopy(copy, 'tab-1', { order: [], hidden: [] }), { keep: 'x' });
  assert.throws(() => writePageLayoutToCopy({}, 'tab-1', { order: ['a b'], hidden: [] }), /Invalid/);
});
