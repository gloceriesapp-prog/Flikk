// Bulk upload rules: CSV or JSON -> rows (one per size) -> products, and what is
// wrong with each row. Pure (bulk.test.ts). The server checks everything again.
// MRP is the selling price and is never filled in; blank stock is 7 and marked.
import { DEFAULT_STOCK, MAX_JSON_PHOTOS, parseProductJson, PRICE_REFUSED } from '../../../../packages/product-form/src/lib/productJson.ts';
import { parseCsv, toCsv, unescapeCell } from './csv.ts';
import { MAX_PACKS, MAX_PHOTOS, UNIT_TYPES, type UnitType } from './review.ts';

export { DEFAULT_STOCK };
export const COLUMNS = ['name', 'name_kn', 'sub_category', 'quantity', 'unit', 'mrp', 'stock', 'photos'] as const;
export type Column = (typeof COLUMNS)[number];
// Kept with a row but not edited in the preview. Optional in CSV and JSON.
export const DETAILS = ['category', 'local_name', 'description', 'ingredients', 'veg'] as const;
export type Detail = (typeof DETAILS)[number];
export type Row = Record<Column, string> & Partial<Record<Detail, string>>;
const DETAIL_MAX: Partial<Record<Detail, number>> = { local_name: 120, description: 2000, ingredients: 2000 };
export const MAX_ROWS = 10_000;
const OPTIONAL: Column[] = ['name_kn', 'stock'];
const KANNADA = /[ಀ-೿]/;

export const productKey = (name: string) => name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
// Downloaded photos often come as "new-42._Kaju_Barfi_0a8a94dd.png" for
// "new-42. Kaju Barfi.png": underscores and that 8-character code do not count.
export const fileKey = (name: string) => name.normalize('NFC').trim().toLowerCase()
  .replace(/_(?=[a-f]{0,7}[0-9])[0-9a-f]{8}(?=\.[a-z]+$)/, '')
  .replace(/[_\s]+/g, ' ');
export const sizeKey = (quantity: number, unit: string) => `${quantity} ${unit}`;
export const photoNames = (cell: string) => cell.split('|').map((name) => name.trim()).filter(Boolean);

export interface BulkFile { rows: Row[]; stores: string[]; json: boolean }

function limit(rows: Row[]): Row[] {
  if (!rows.length) throw new Error('The file has no products.');
  if (rows.length > MAX_ROWS) throw new Error(`Up to ${MAX_ROWS} rows per file. Split it into smaller files.`);
  return rows;
}

export function readRows(text: string): Row[] {
  const [header, ...lines] = parseCsv(text);
  const at = new Map((header ?? []).map((name, i) => [name.trim().toLowerCase(), i]));
  if (at.has('price')) throw new Error(PRICE_REFUSED);
  const missing = COLUMNS.filter((c) => !OPTIONAL.includes(c) && !at.has(c));
  if (missing.length) throw new Error(`The file is missing these columns: ${missing.join(', ')}. Use the template.`);
  const rows = lines.filter((line) => line.some((cell) => cell.trim()))
    .map((line) => Object.fromEntries([...COLUMNS, ...DETAILS.filter((c) => at.has(c))]
      .map((c) => [c, unescapeCell(line[at.get(c) ?? -1] ?? '').trim()])) as Row);
  return limit(rows);
}

export function readFile(fileName: string, text: string): BulkFile {
  if (!/\.json$/i.test(fileName)) return { rows: readRows(text), stores: [], json: false };
  const { products } = parseProductJson(text);
  const rows = products.flatMap((p) => p.sizes.map((size): Row => ({
    name: p.name, name_kn: p.nameKn, sub_category: p.subCategory, quantity: size.quantity, unit: size.unit,
    mrp: size.mrp, stock: size.stock, photos: p.photos.join('|'),
    category: p.category, local_name: p.localName, description: p.description, ingredients: p.ingredients, veg: p.isVeg === null ? '' : String(p.isVeg),
  })));
  return { rows: limit(rows), stores: [...new Set(products.map((p) => p.store).filter(Boolean))], json: true };
}

// The shape asked for, with mrp left empty so an untouched template cannot upload.
export const jsonTemplate = () => `${JSON.stringify([{ store: '[Shop name]', name: '...', name_kn: '...', local_name: '',
  category: '', sub_category: '...', description: '', ingredients: '', veg: null,
  photos: ['a.jpg', 'a-2.jpg'], sizes: [{ unit: 'kg', quantity: 1, mrp: null, stock: DEFAULT_STOCK }] }], null, 2)}\n`;

export interface Named { id: string; name: string }
export interface ExistingProduct { key: string; sizes: string[]; mine: boolean }
export interface CheckContext {
  categories: Named[];
  subCategories: (Named & { category_id: string })[];
  photos: Set<string>; // fileKey of each chosen photo
  repeatedPhotos: Set<string>;
  existing: Map<string, ExistingProduct>;
  picks?: Record<string, string>; // productKey -> categoryId, when a sub-category name is in two
}
export interface BulkPack { quantity: number; unitType: UnitType; mrp: number; stock: number; stockDefaulted: boolean }
export interface BulkProduct {
  key: string; name: string; nameKn: string; categoryId: string; subCategoryId: string;
  photos: string[]; packs: BulkPack[]; rows: number[];
  localName: string; description: string; ingredients: string; isVeg: boolean | null;
}
export type RowStatus = 'ready' | 'error' | 'held' | 'done';
export interface RowState { status: RowStatus; errors: string[]; choices?: Named[] }

// Plain digits only: "₹40", "1,200" and "40.999" are mistakes to show, not guess.
const money = (text: string) => (/^\d{1,7}(\.\d{1,2})?$/.test(text) ? Number(text) : null);
const unitOf = (text: string) => UNIT_TYPES.find((u) => u === text.toLowerCase()) ?? null;
const UNIT_LABEL = (unit: UnitType) => (unit === 'l' ? 'L' : unit);

function rowErrors(row: Row): { errors: string[]; pack: BulkPack | null } {
  const errors: string[] = [];
  const length = row.name.replace(/\s+/g, ' ').length;
  if (length < 2 || length > 120) errors.push('Name must be 2–120 characters.');
  if (row.name_kn && (!KANNADA.test(row.name_kn) || row.name_kn.length > 200)) errors.push('name_kn must be in Kannada script.');
  const quantity = /^\d{1,6}(\.\d{1,3})?$/.test(row.quantity) ? Number(row.quantity) : 0;
  if (!(quantity > 0 && quantity <= 100_000)) errors.push('Enter a quantity.');
  const unitType = unitOf(row.unit);
  if (!unitType) errors.push(`Unit must be one of ${UNIT_TYPES.map(UNIT_LABEL).join(', ')}.`);
  const mrp = money(row.mrp);
  if (!row.mrp) errors.push('MRP is missing.');
  else if (mrp === null || !(mrp > 0 && mrp <= 1_000_000)) errors.push('MRP must be a number above 0.');
  const stock = !row.stock ? DEFAULT_STOCK : /^\d{1,6}$/.test(row.stock) && Number(row.stock) <= 100_000 ? Number(row.stock) : null;
  if (stock === null) errors.push('Stock must be a whole number, 0 or more.');
  const pack = errors.length || !unitType || mrp === null || stock === null ? null : { quantity, unitType, mrp, stock, stockDefaulted: !row.stock };
  return { errors, pack };
}

/** One state per row, and the products that are ready to upload. */
export function checkRows(rows: Row[], context: CheckContext): { states: RowState[]; products: BulkProduct[] } {
  const states: RowState[] = rows.map(() => ({ status: 'ready', errors: [] }));
  const groups = new Map<string, number[]>();
  rows.forEach((row, i) => {
    const key = productKey(row.name);
    const list = groups.get(key);
    if (list) list.push(i); else groups.set(key, [i]);
  });
  const products: BulkProduct[] = [];

  for (const [key, indexes] of groups) {
    const all = (message: string) => indexes.forEach((i) => states[i].errors.push(message));
    const packs: BulkPack[] = [];
    indexes.forEach((i) => {
      const { errors, pack } = rowErrors(rows[i]);
      states[i].errors.push(...errors);
      if (pack) packs.push(pack);
    });
    const sizes = indexes.map((i) => sizeKey(Number(rows[i].quantity), rows[i].unit.toLowerCase()));
    indexes.forEach((i, n) => { if (sizes.indexOf(sizes[n]) !== sizes.lastIndexOf(sizes[n])) states[i].errors.push('This size is in the file twice.'); });
    if (indexes.length > MAX_PACKS) all(`A product can have at most ${MAX_PACKS} sizes.`);

    // One value per product; blank cells on the other sizes are fine.
    const one = (column: Column | Detail, label: string) => {
      const values = [...new Set(indexes.map((i) => (rows[i][column] ?? '').toLowerCase()).filter(Boolean))];
      if (values.length > 1) all(`Sizes of one product have different ${label}.`);
      return indexes.map((i) => rows[i][column]).find(Boolean) ?? '';
    };
    const detail = (column: Detail) => {
      const value = one(column, `${column} values`);
      const max = DETAIL_MAX[column];
      if (max && value.length > max) all(`${column} is longer than ${max} characters.`);
      return value;
    };
    const veg = detail('veg').toLowerCase();
    if (veg && veg !== 'true' && veg !== 'false') all('veg must be true or false.');
    const details = { localName: detail('local_name'), description: detail('description'), ingredients: detail('ingredients'), isVeg: veg === 'true' ? true : veg === 'false' ? false : null };
    const subName = one('sub_category', 'sub-categories');
    const photos = photoNames(one('photos', 'photos')).map(fileKey);
    const nameKn = one('name_kn', 'Kannada names');

    // The category comes from the sub-category. One given must be its own.
    let subs = context.subCategories.filter((s) => s.name.trim().toLowerCase() === subName.toLowerCase()
      && context.categories.some((c) => c.id === s.category_id));
    const category = detail('category');
    // No sub-category, but a category that has only one: that one is meant.
    if (!subName && category) {
      const parent = context.categories.find((c) => c.name.trim().toLowerCase() === category.toLowerCase());
      const only = context.subCategories.filter((s) => s.category_id === parent?.id);
      if (only.length === 1) subs = only;
    }
    if (category && subName && subs.length) {
      const parents = context.categories.filter((c) => subs.some((s) => s.category_id === c.id));
      const match = parents.filter((c) => c.name.trim().toLowerCase() === category.toLowerCase());
      if (match.length) subs = subs.filter((s) => match.some((c) => c.id === s.category_id));
      else all(`“${subName}” is under ${parents.map((c) => c.name).join(' and ')}, not “${category}”. Fix the category or remove it.`);
    }
    const sub = subs.length === 1 ? subs[0] : subs.find((s) => s.category_id === context.picks?.[key]);
    let choices: Named[] | undefined;
    if (!subName && !sub) all('Sub-category is missing.');
    else if (!subs.length) all('Unknown sub-category.');
    else if (subs.length > 1) {
      choices = context.categories.filter((c) => subs.some((s) => s.category_id === c.id));
      if (!sub) all('This sub-category is in more than one category. Pick the category.');
    }

    if (!photos.length) all('Photo is missing.');
    if (photos.length > MAX_JSON_PHOTOS || photos.length > MAX_PHOTOS) all(`A product can have at most ${MAX_PHOTOS} photos.`);
    if (new Set(photos).size !== photos.length) all('A photo is listed twice.');
    for (const file of photos) if (context.repeatedPhotos.has(file)) all(`Two chosen photos are named ${file}.`);

    const found = context.existing.get(key);
    if (found && key) {
      const wanted = packs.map((p) => sizeKey(p.quantity, p.unitType));
      if (found.mine && wanted.length === indexes.length && wanted.length === found.sizes.length && wanted.every((s) => found.sizes.includes(s))) {
        indexes.forEach((i) => { states[i] = { status: 'done', errors: [] }; });
        continue;
      }
      all(found.mine ? 'Already uploaded with other sizes. Change the sizes in the catalogue.' : 'This store already has a product with that name.');
    } else {
      for (const file of photos) if (!context.repeatedPhotos.has(file) && !context.photos.has(file)) all(`Photo ${file} is not in the chosen folder.`);
    }

    if (indexes.some((i) => states[i].errors.length)) {
      indexes.forEach((i) => {
        const errors = [...new Set(states[i].errors)];
        states[i] = errors.length ? { status: 'error', errors, choices } : { status: 'held', errors: ['Another size of this product has an error.'], choices };
      });
      continue;
    }
    if (choices) indexes.forEach((i) => { states[i].choices = choices; });
    products.push({
      key, name: rows[indexes[0]].name.normalize('NFC').replace(/\s+/g, ' '), nameKn, categoryId: sub!.category_id,
      subCategoryId: sub!.id, photos, packs, rows: indexes, ...details,
    });
  }
  return { states, products };
}

/** Everything not uploaded, with why, in the template's columns. */
export function failureReport(rows: Row[], states: RowState[], failed: Map<number, string>, firstLine = 2): string {
  const extras = DETAILS.filter((c) => rows.some((row) => row[c]));
  const lines = rows.flatMap((row, i) => {
    const reason = failed.get(i) ?? (states[i].status === 'error' || states[i].status === 'held' ? states[i].errors.join(' ') : '');
    return reason ? [[String(i + firstLine), ...COLUMNS.map((c) => row[c]), ...extras.map((c) => row[c] ?? ''), reason]] : [];
  });
  return toCsv([['line', ...COLUMNS, ...extras, 'reason'], ...lines]);
}

export interface BulkDetails { localName: string; description: string; ingredients: string; isVeg: boolean | null }
export interface BulkRequest { fields: Record<string, unknown>; stocks: number[]; defaulted: boolean[]; nameKn: string; details: BulkDetails }

/** The server's own check of one upload request: MRP only, and stock must be sent. */
export function bulkRequest(raw: unknown): BulkRequest | string {
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const packs = Array.isArray(body.packs) ? (body.packs as Record<string, unknown>[]) : [];
  const stocks: number[] = [];
  const defaulted: boolean[] = [];
  for (const pack of packs) {
    if (!pack || 'price' in pack || 'markup' in pack) return 'Send MRP only: it is the selling price.';
    if (typeof pack.mrp !== 'number' || !(pack.mrp > 0)) return 'MRP is missing.';
    const stock = pack.stock;
    if (typeof stock !== 'number' || !Number.isInteger(stock) || stock < 0 || stock > 100_000) return 'Stock is missing.';
    if (pack.stockDefaulted === true && stock !== DEFAULT_STOCK) return 'Stock is missing.';
    stocks.push(stock);
    defaulted.push(pack.stockDefaulted === true);
  }
  const nameKn = typeof body.nameKn === 'string' ? body.nameKn.trim() : '';
  if (nameKn && (!KANNADA.test(nameKn) || nameKn.length > 200)) return 'name_kn must be in Kannada script.';
  const given = (value: unknown, column: Detail) => {
    const text = typeof value === 'string' ? value.trim() : '';
    return text.length > DETAIL_MAX[column]! ? null : text;
  };
  const localName = given(body.localName, 'local_name');
  const description = given(body.description, 'description');
  const ingredients = given(body.ingredients, 'ingredients');
  if (localName === null || description === null || ingredients === null) return 'A text field is too long.';
  return {
    details: { localName, description, ingredients, isVeg: typeof body.isVeg === 'boolean' ? body.isVeg : null },
    fields: { storeId: body.storeId, name: body.name, categoryId: body.categoryId, subCategoryId: body.subCategoryId,
      photos: body.photoUrls, packs: packs.map((p) => ({ quantity: p.quantity, unitType: p.unitType, mrp: p.mrp })) },
    stocks,
    defaulted,
    nameKn,
  };
}
