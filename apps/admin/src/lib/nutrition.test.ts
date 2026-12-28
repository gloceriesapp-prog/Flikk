import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packTemplate, tableCells, toPackTable, packView, toIngredients, toNutrition } from './nutrition';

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
  assert.throws(() => toNutrition({ nutrition: { basis: 'Per 100 g', rows: Array.from({ length: 31 }, () => ({ label: 'a', value: '1' })) } }), /30 rows/);
});

test('ingredients are trimmed, cleared when blank, and capped', () => {
  assert.equal(toIngredients({}), undefined);
  assert.equal(toIngredients({ ingredients: '  ' }), null);
  assert.equal(toIngredients({ ingredients: ' Wheat flour, salt ' }), 'Wheat flour, salt');
  assert.throws(() => toIngredients({ ingredients: 'x'.repeat(2001) }), /2000 characters/);
});

test('a pack table keeps extra columns, bold cells, full lines and gaps', () => {
  const saved = toNutrition({ nutrition: { style: 'table', columns: 3, basis: 'Nutritional Information', note: ' * approx ', rows: [
    { label: ' 10 servings per container ', value: 'ignored', full: true },
    { label: 'Amount per 100 g*', value: '', more: ['%RDA#'], bold: [true, true, true] },
    { label: 'Cholesterol (mg)', value: '220' },
    { label: '', value: '' },
  ] } });
  assert.deepEqual(saved, { style: 'table', columns: 3, basis: 'Nutritional Information', note: '* approx', rows: [
    { label: '10 servings per container', value: '', full: true },
    { label: 'Amount per 100 g*', value: '', more: ['%RDA#'], bold: [true, true, true] },
    { label: 'Cholesterol (mg)', value: '220', more: [''] },
  ] });
  // The header joins its empty middle cell; a trailing empty cell stays.
  assert.deepEqual(tableCells(saved!.rows[1]!, 3).map((cell) => [cell.text, cell.span]), [['Amount per 100 g*', 2], ['%RDA#', 1]]);
  assert.deepEqual(tableCells(saved!.rows[2]!, 3).map((cell) => cell.span), [1, 1, 1]);
});

test('the pack layout carries names only, never numbers', () => {
  const template = packTemplate();
  assert.equal(template.rows.every((row) => row.value === ''), true);
  assert.throws(() => toNutrition({ nutrition: { ...template, columns: 5 } }), /2 to 4 columns/);
});

test('switching a simple list to the pack table adds the label heading, keeping the numbers', () => {
  const list = { basis: 'Per 100 g', rows: [{ label: 'Energy (kcal)', value: '724' }] };
  const table = toPackTable(list);
  assert.equal(table.basis, 'Nutritional Information');
  assert.equal(table.columns, 3);
  assert.deepEqual(table.rows.map((row) => row.label), ['', 'Serving size', 'Amount per 100 g*', 'Energy (kcal)']);
  assert.equal(table.rows[3]!.value, '724');
  // Nothing is added twice.
  assert.equal(toPackTable(table).rows.length, table.rows.length);
});

test('a joined row draws name and value in one box', () => {
  const cells = tableCells({ label: 'Serving size', value: '10 g', join: true }, 3);
  assert.deepEqual(cells.map((cell) => [cell.text, cell.span, cell.side ?? '']), [['Serving size', 2, '10 g'], ['', 1, '']]);
});

test('every product is drawn as a pack label, with nothing made up', () => {
  const view = packView({ basis: 'Per 100 g', rows: [{ label: 'Energy', value: '23 kcal' }] });
  assert.equal(view.basis, 'Nutritional Information');
  assert.equal(view.columns, 2);
  assert.deepEqual(view.rows.map((row) => [row.label, row.value]), [['Amount per 100 g', ''], ['Energy', '23 kcal']]);
  // An unfilled template hides its empty serving size line and %RDA column.
  const blank = packView({ ...packTemplate(), rows: packTemplate().rows.map((row) => (row.label.startsWith('Energy') ? { ...row, value: '724' } : row)) });
  assert.ok(!blank.rows.some((row) => row.label === 'Serving size'));
  assert.equal(blank.columns, 2);
  const rda = packView({ ...packTemplate(), rows: [...packTemplate().rows, { label: 'Iron', value: '1', more: ['2%'] }] });
  assert.equal(rda.columns, 3);
});
