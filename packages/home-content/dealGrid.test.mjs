import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dealFade, readDealGrid, readWelcomeStyle, writeDealGridToCopy } from './dealGrid.js';

const tile = { title: 'Kitchen', imageUrl: 'https://img.test/k.png', targetType: 'search' };
const id = '00000000-0000-4000-8000-000000000001';
const grid = { tallTitle: 'New deals', tiles: [tile, tile, tile, tile] };

test('saves the style and the grid, dropping bad and repeated products', () => {
  const { copy } = writeDealGridToCopy({ keep: 'x' }, { ...grid, cardColor: '#abcdef', products: [{ id, name: 'A' }, { id }, { id: 'nope' }] }, 'grid');
  assert.equal(copy.keep, 'x');
  assert.equal(readWelcomeStyle(copy), 'grid');
  const saved = readDealGrid(copy);
  assert.equal(saved.ready, true);
  assert.equal(saved.cardColor, '#ABCDEF');
  assert.deepEqual(saved.products, [{ id, name: 'A' }]);
});

test('needs a complete grid only when the grid is shown', () => {
  assert.throws(() => writeDealGridToCopy({}, { tallTitle: 'x' }, 'grid'), /Small card 1 needs a title/);
  assert.equal(readDealGrid(writeDealGridToCopy({}, { tallTitle: 'x' }, 'default').copy).ready, false);
  assert.throws(() => writeDealGridToCopy({}, grid, 'other'), /Choose what to show/);
  assert.equal(readWelcomeStyle({}), 'default');
});

test('fades the top from a lighter or darker shade unless admin picked one', () => {
  assert.equal(dealFade({ fadeColor: '', headerColor: '#000000' }), '#000000');
  assert.equal(dealFade({ fadeColor: '', headerColor: '#FFFFFF' }), '#FFFFFF');
  assert.equal(dealFade({ fadeColor: '#123456', headerColor: '#FFFFFF' }), '#123456');
  assert.equal(readDealGrid({}).fadeColor, '');
});
