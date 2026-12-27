import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toNutrition } from './nutrition';

test('nutrition is left alone when not sent and removed when cleared', () => {
  assert.equal(toNutrition({}), undefined);
  assert.equal(toNutrition({ nutrition: null }), null);
  assert.equal(toNutrition({ nutrition: { basis: 'Per 100 g', rows: [{ label: ' ', value: '' }] } }), null);
});

test('rows are trimmed and keep their order', () => {
  assert.deepEqual(toNutrition({ nutrition: { basis: ' Per 100 ml ', rows: [{ label: ' Energy ', value: ' 23 kcal ' }, { label: '', value: '' }, { label: 'Protein', value: '2.9 g' }] } }),
    { basis: 'Per 100 ml', rows: [{ label: 'Energy', value: '23 kcal' }, { label: 'Protein', value: '2.9 g' }] });
});

test('half-filled, oversized and unheaded tables are refused', () => {
  const one = (label: string, value: string, basis = 'Per 100 g') => () => toNutrition({ nutrition: { basis, rows: [{ label, value }] } });
  assert.throws(one('Fiber', ''), /value for Fiber/);
  assert.throws(one('', '2 g'), /Name the nutrition row/);
  assert.throws(one('Energy', '1 kcal', ' '), /Per 100 g/);
  assert.throws(one('x'.repeat(41), '1 g'), /names/);
  assert.throws(() => toNutrition({ nutrition: { basis: 'Per 100 g', rows: Array.from({ length: 21 }, () => ({ label: 'a', value: '1' })) } }), /20 rows/);
});
