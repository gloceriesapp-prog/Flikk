import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bulkRequest, checkRows, failureReport, jsonTemplate, productKey, readFile, readRows, type CheckContext, type Row, fileKey } from './bulk.ts';
import { decodeUtf8, escapeCell, parseCsv, toCsv } from './csv.ts';
import { validateInput } from './review.ts';

const context = (over: Partial<CheckContext> = {}): CheckContext => ({
  categories: [{ id: 'c1', name: 'Bakery' }, { id: 'c2', name: 'Snacks' }],
  subCategories: [{ id: 's1', category_id: 'c1', name: 'Bread' }, { id: 's2', category_id: 'c1', name: 'Rusk' }, { id: 's3', category_id: 'c2', name: 'Rusk' }],
  photos: new Set(['a.jpg', 'a-2.jpg', 'a-3.jpg', 'a-4.jpg', 'a-5.jpg', 'a-6.jpg']),
  repeatedPhotos: new Set(),
  existing: new Map(),
  ...over,
});
const row = (over: Partial<Row> = {}): Row => ({
  name: 'Test Bread', name_kn: '', sub_category: 'Bread', quantity: '500', unit: 'g', mrp: '50', stock: '3', photos: 'a.jpg', ...over,
});
const errors = (over: Partial<Row>, c = context()) => checkRows([row(over)], c).states[0].errors.join(' ');

test('reads quoted cells, a BOM, CRLF and Kannada', () => {
  const rows = readRows('﻿name,name_kn,sub_category,quantity,unit,mrp,stock,photos\r\n"Bread, ""soft""",ಬ್ರೆಡ್,Bread,500,g,40,0,a.jpg|a-2.jpg\r\n\r\n');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, 'Bread, "soft"');
  assert.equal(rows[0].name_kn, 'ಬ್ರೆಡ್');
  assert.equal(rows[0].photos, 'a.jpg|a-2.jpg');
  assert.deepEqual(parseCsv('a,"b\nc"'), [['a', 'b\nc']]);
  assert.throws(() => readRows('name,mrp\nx,1'), /missing these columns/);
  assert.throws(() => decodeUtf8(new Uint8Array([0x4d, 0xf6])), /not UTF-8/);
  assert.equal(decodeUtf8(new TextEncoder().encode('ಅಕ್ಕಿ')), 'ಅಕ್ಕಿ');
});

test('a price column is refused', () => {
  const head = 'name,sub_category,quantity,unit,mrp,photos';
  assert.throws(() => readRows(`${head},price\nx,Bread,1,pc,5,a.jpg,4`), /MRP is the selling price/);
  assert.equal(readRows(`${head},category\nx,Bread,1,pc,5,a.jpg,Toys`)[0].category, 'Toys');
});

test('JSON becomes the same rows as CSV', () => {
  const file = readFile('items.json', JSON.stringify([{ store: 'Test Shop', name: 'Test Bread', name_kn: 'ಬ್ರೆಡ್', sub_category: 'Bread',
    photos: ['a.jpg', 'a-2.jpg'], sizes: [{ unit: 'kg', quantity: 1, mrp: 80, stock: 0 }, { unit: 'g', quantity: 500, mrp: 45 }] }]));
  assert.deepEqual(file.stores, ['Test Shop']);
  const none = { category: '', local_name: '', description: '', ingredients: '', veg: '' };
  assert.deepEqual(file.rows, [
    row({ ...none, name_kn: 'ಬ್ರೆಡ್', quantity: '1', unit: 'kg', mrp: '80', stock: '0', photos: 'a.jpg|a-2.jpg' }),
    row({ ...none, name_kn: 'ಬ್ರೆಡ್', mrp: '45', stock: '', photos: 'a.jpg|a-2.jpg' }),
  ]);
  const { products } = checkRows(file.rows, context());
  assert.deepEqual(products[0].photos, ['a.jpg', 'a-2.jpg']);
  assert.deepEqual(products[0].packs, [
    { quantity: 1, unitType: 'kg', mrp: 80, stock: 0, stockDefaulted: false },
    { quantity: 500, unitType: 'g', mrp: 45, stock: 7, stockDefaulted: true },
  ]);
  assert.throws(() => readFile('x.json', '{'), /not valid JSON/);
  assert.throws(() => readFile('x.json', '[{"name":"x","sizes":[{"price":5}]}]'), /MRP is the selling price/);
});

test('the untouched JSON template cannot upload', () => {
  const { rows } = readFile('template.json', jsonTemplate());
  assert.match(checkRows(rows, context()).states[0].errors.join(' '), /MRP is missing/);
});

test('formula cells are escaped and read back as typed', () => {
  for (const value of ['=1+1', '+91', '-5', '@x', '\tx']) assert.ok(escapeCell(value).replace(/^"/, '').startsWith("'"), value);
  assert.equal(escapeCell('a,b'), '"a,b"');
  const again = { rows: readRows(toCsv([['name', 'sub_category', 'quantity', 'unit', 'mrp', 'photos'], ['=HYPERLINK("x")', 'Bread', '1', 'pc', '5', 'a.jpg']])) };
  assert.equal(again.rows[0].name, '=HYPERLINK("x")');
});

test('rows with one name are sizes of one product', () => {
  const { products, states } = checkRows([row(), row({ name: ' test  bread ', quantity: '1', unit: 'KG', mrp: '70', photos: '' })], context());
  assert.deepEqual(states.map((s) => s.status), ['ready', 'ready']);
  assert.equal(products.length, 1);
  assert.equal(products[0].categoryId, 'c1');
  assert.equal(products[0].packs.length, 2);
  assert.equal(productKey(' Test   BREAD '), 'test bread');
});

test('MRP is never filled in; blank stock is 7 and 0 stays 0', () => {
  assert.equal(errors({ mrp: '' }), 'MRP is missing.');
  assert.equal(checkRows([row({ stock: '' })], context()).products[0].packs[0].stock, 7);
  assert.equal(checkRows([row({ stock: '0' })], context()).products[0].packs[0].stock, 0);
});

test('1 to 5 photos', () => {
  assert.match(errors({ photos: '' }), /Photo is missing/);
  assert.equal(errors({ photos: 'a.jpg|a-2.jpg|a-3.jpg|a-4.jpg|a-5.jpg' }), '');
  assert.match(errors({ photos: 'a.jpg|a-2.jpg|a-3.jpg|a-4.jpg|a-5.jpg|a-6.jpg' }), /at most 5 photos/);
  assert.match(errors({ photos: 'a.jpg|b.jpg' }), /b\.jpg is not in the chosen folder/);
  assert.match(errors({ photos: 'a.jpg|A.jpg' }), /listed twice/);
  assert.match(errors({}, context({ repeatedPhotos: new Set(['a.jpg']) })), /Two chosen photos/);
});

test('a sub-category in two categories has to be picked', () => {
  const [state] = checkRows([row({ sub_category: 'Rusk' })], context()).states;
  assert.match(state.errors.join(), /more than one category/);
  assert.deepEqual(state.choices?.map((c) => c.name), ['Bakery', 'Snacks']);
  const picked = checkRows([row({ sub_category: 'Rusk' })], context({ picks: { 'test bread': 'c2' } }));
  assert.equal(picked.states[0].status, 'ready');
  assert.deepEqual([picked.products[0].categoryId, picked.products[0].subCategoryId], ['c2', 's3']);
});

test('each other kind of bad row', () => {
  assert.match(errors({ mrp: '₹40' }), /must be a number/);
  assert.match(errors({ mrp: '0' }), /must be a number/);
  assert.match(errors({ unit: 'packet' }), /Unit must be/);
  assert.match(errors({ sub_category: 'Cake' }), /Unknown sub-category/);
  assert.match(errors({ name_kn: 'bread' }), /Kannada script/);
  assert.match(errors({ stock: '2.5' }), /whole number/);
  assert.match(errors({ stock: '-1' }), /whole number/);
});

test('one bad size holds the whole product, not other products', () => {
  const { states, products } = checkRows([row(), row({ quantity: '1', unit: 'kg', mrp: '' }), row({ name: 'Other' })], context());
  assert.deepEqual(states.map((s) => s.status), ['held', 'error', 'ready']);
  assert.deepEqual(products.map((p) => p.name), ['Other']);
});

test('duplicate sizes and more than 8 sizes', () => {
  assert.match(checkRows([row(), row()], context()).states[0].errors.join(), /twice/);
  const nine = Array.from({ length: 9 }, (_, i) => row({ quantity: String(i + 1) }));
  assert.match(checkRows(nine, context()).states[0].errors.join(), /at most 8/);
});

test('already in the store: mine with the same sizes is done, anything else is an error', () => {
  const existing = (mine: boolean, sizes: string[]) => context({ photos: new Set(), existing: new Map([['test bread', { key: 'test bread', sizes, mine }]]) });
  assert.equal(checkRows([row()], existing(true, ['500 g'])).states[0].status, 'done');
  assert.match(checkRows([row()], existing(true, ['1 kg'])).states[0].errors.join(), /other sizes/);
  assert.match(checkRows([row()], existing(false, ['500 g'])).states[0].errors.join(), /already has a product/);
});

test('the report lists only what did not upload', () => {
  const rows = [row(), row({ name: '=Bad', mrp: '' }), row({ name: 'Third' })];
  const { states } = checkRows(rows, context());
  const report = parseCsv(failureReport(rows, states, new Map([[2, 'No connection.']])));
  assert.equal(report.length, 3);
  assert.deepEqual([report[1][0], report[1][1], report[1].at(-1)], ['3', "'=Bad", 'MRP is missing.']);
  assert.equal(report[2].at(-1), 'No connection.');
});

test('the server takes MRP only and sells at it', () => {
  const uuid = '00000000-0000-4000-8000-000000000001';
  const pack = { quantity: 1, unitType: 'kg', mrp: 90, stock: 7, stockDefaulted: true };
  const body = { storeId: uuid, name: 'Test', categoryId: uuid, subCategoryId: uuid, photoUrls: ['u1', 'u2'], packs: [pack] };
  const parsed = bulkRequest(body);
  assert.ok(typeof parsed === 'object');
  assert.deepEqual([parsed.stocks, parsed.defaulted], [[7], [true]]);
  const input = validateInput(parsed.fields, () => true);
  assert.ok(typeof input === 'object', String(input));
  assert.deepEqual([input.packs[0].price, input.packs[0].mrp, input.packs[0].markup], [90, 90, 0]);
  const bad = (over: Record<string, unknown>) => bulkRequest({ ...body, packs: [{ ...pack, ...over }] });
  assert.match(String(bad({ price: 50 })), /MRP only/);
  assert.match(String(bad({ markup: 5 })), /MRP only/);
  assert.equal(bad({ mrp: null }), 'MRP is missing.');
  assert.equal(bad({ stock: undefined }), 'Stock is missing.');
  assert.equal(bad({ stock: 3 }), 'Stock is missing.');
  const six = bulkRequest({ ...body, photoUrls: ['1', '2', '3', '4', '5', '6'] });
  assert.match(String(typeof six === 'object' && validateInput(six.fields, () => true)), /between 1 and 5 photos/);
});

test('a category must be the sub-category\'s own, and picks between two', () => {
  const named = context().categories;
  const right = checkRows([row({ category: named[0].name.toUpperCase() })], context());
  assert.equal(right.products.length, 1);
  assert.match(checkRows([row({ category: 'Toys' })], context()).states[0].errors.join(), /is under .*, not “Toys”/);
  const either = checkRows([row({ sub_category: 'Rusk', category: named[1].name })], context());
  assert.deepEqual([either.products[0].subCategoryId, either.states[0].choices], ['s3', undefined]);
});

test('description, local name, ingredients and veg go with the product', () => {
  const file = readFile('pasted.json', JSON.stringify({ name: 'Test Bread', sub_category: 'Bread', local_name: 'Pav', description: 'Soft', ingredients: 'Wheat', veg: true,
    photos: ['a.jpg'], sizes: [{ unit: 'g', quantity: 500, mrp: 50 }] }));
  const [product] = checkRows(file.rows, context()).products;
  assert.deepEqual([product.localName, product.description, product.ingredients, product.isVeg], ['Pav', 'Soft', 'Wheat', true]);
  assert.match(checkRows([row({ veg: 'yes' })], context()).states[0].errors.join(), /veg must be/);
});

test('a downloaded photo name matches the one in the list', () => {
  assert.equal(fileKey('new-42._Kaju_Barfi_0a8a94dd.png'), fileKey('new-42. Kaju Barfi.png'));
  assert.notEqual(fileKey('new-42. Kaju Barfi.png'), fileKey('new-43. Kaju Barfi.png'));
  assert.equal(fileKey('photo_deadbeef.png'), 'photo deadbeef.png'); // letters only: a word, not a code
});

test('a missing sub-category is filled from a category that has only one', () => {
  assert.equal(errors({ sub_category: '', category: 'Snacks' }), '');
  assert.equal(checkRows([row({ sub_category: '', category: 'Snacks' })], context()).products[0].subCategoryId, 's3');
  assert.match(errors({ sub_category: '', category: 'Bakery' }), /Sub-category is missing/); // two to pick from
});

test('"photo" is read like "photos"', () => {
  const file = readFile('a.json', JSON.stringify([{ name: 'A', photo: 'a.webp', sizes: [{ unit: 'kg', quantity: 1, mrp: 10 }] }]));
  assert.equal(file.rows[0].photos, 'a.webp');
});
