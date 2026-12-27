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

test('saving a page keeps the other pages rows and order', async () => {
  const { savePageToCopy } = await import('./pageSave.js');
  const card = { title: 'Fruits', targetType: 'search' };
  const first = savePageToCopy({ keep: 'x' }, 'tab-a', { order: ['s1'], hidden: [] }, [{ id: 'a', layout: 'tall', enabled: true, cards: [card] }]);
  const next = savePageToCopy(first.copy, 'tab-b', { order: ['s2'], hidden: [] }, [{ id: 'b', layout: 'tall', enabled: true, look: 'spotlight', cards: [card] }]);
  assert.deepEqual(next.rows.map((row) => row.id), ['b']);
  assert.equal(next.copy.keep, 'x');
  assert.ok(next.copy['home.cardRows.a']);
  assert.deepEqual(readPageLayout(next.copy, 'tab-a'), { order: ['s1'], hidden: [] });
  assert.throws(() => savePageToCopy({}, 'all', { order: [], hidden: [] }, []), /Choose a page/);
});

test('the general App copy page keeps the saved page order', async () => {
  const { pickCopy } = await import('./managedCopy.js');
  assert.deepEqual(pickCopy({ 'home.pageOrder.tab-a': '{}', 'home.title': 'x' }, true), { 'home.pageOrder.tab-a': '{}' });
});
