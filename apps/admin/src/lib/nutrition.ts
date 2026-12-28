// The product page's nutrition table. Values are typed from the pack label as text.
// Every product is drawn as a pack label (`packView`): up to four columns, bold
// cells and full-width lines. Older saved data is a plain name and value list. Every row keeps `label` and `value`,
// so apps installed before the pack table still show the first two columns.
export interface NutritionRow { label: string; value: string; more?: string[]; bold?: boolean[]; full?: boolean; join?: boolean }
export interface Nutrition { basis: string; rows: NutritionRow[]; style?: 'table'; columns?: number; note?: string; tone?: 'white' }

export const NUTRITION_BASES = ['Per 100 g', 'Per 100 ml', 'Per serving'];
export const USUAL_NUTRIENTS = ['Energy', 'Protein', 'Carbohydrate', 'Fiber', 'Sugars', 'Total Fat'];
export const NUTRITION_LIMITS = { rows: 30, label: 40, value: 30, line: 80, basis: 40, note: 200, columns: 4, bytes: 7000 };

const PACK_TITLE = 'Nutritional Information';

/**
 * Turns a list (or an unfinished table) into the printed-label layout: title,
 * servings line, serving size, then the "Amount per … | %RDA" header. Only what
 * is missing is added, and no numbers are ever filled in.
 */
export function toPackTable(value: Nutrition): Nutrition {
  const has = (test: (row: NutritionRow) => boolean) => value.rows.some(test);
  const per = /^per /i.test(value.basis) ? value.basis : 'Per 100 g';
  const head: NutritionRow[] = [
    ...(has((row) => !!row.full) ? [] : [{ label: '', value: '', full: true }]),
    ...(has((row) => /serving size/i.test(row.label)) ? [] : [{ label: 'Serving size', value: '', join: true }]),
    ...(has((row) => /^amount per/i.test(row.label)) ? []
      : [{ label: `${per.replace(/^per/i, 'Amount per')}*`, value: '', more: ['%RDA#'], bold: [true, true, true], join: true }]),
  ];
  return {
    ...value,
    style: 'table',
    columns: Math.max(value.columns ?? 3, 3),
    basis: !value.basis || /^per /i.test(value.basis) ? PACK_TITLE : value.basis,
    rows: [...head, ...value.rows],
  };
}

/**
 * The one layout every product's nutrition is drawn in: the printed pack label.
 * Adds the title and the "Amount per …" line when the saved data has none, and
 * leaves out an empty serving size line and empty columns. No numbers are added.
 */
export function packView(value: Nutrition): Nutrition {
  const filled = (row: Nutrition['rows'][number]) => [row.value, ...(row.more ?? [])].some((cell) => !!cell?.trim());
  const rows = value.rows.filter((row) => (row.label.trim() || filled(row)) && !(/^serving size/i.test(row.label) && !filled(row)));
  const per = /^per /i.test(value.basis) ? value.basis : '';
  if (per && !rows.some((row) => /^amount per/i.test(row.label))) {
    const first = rows.findIndex((row) => !row.full && !/^serving size/i.test(row.label));
    rows.splice(first < 0 ? rows.length : first, 0, { label: per.replace(/^per/i, 'Amount per'), value: '', bold: [true, true, true], join: true });
  }
  // A third column is shown only when some nutrient has something in it.
  const used = rows.filter((row) => !row.full && !/^amount per/i.test(row.label))
    .reduce((most, row) => Math.max(most, ...(row.more ?? []).map((cell, i) => (cell?.trim() ? i + 3 : 2))), 2);
  return { ...value, style: 'table', basis: !value.basis || per ? PACK_TITLE : value.basis, columns: Math.min(used, value.columns ?? 2), rows };
}

/** Row names of a usual Indian pack label, ready for the admin to type the numbers. */
export function packTemplate(): Nutrition {
  const row = (label: string, strong = false): NutritionRow => ({ label, value: '', ...(strong ? { bold: [true] } : {}) });
  return toPackTable({
    basis: 'Per 100 g',
    rows: [
      row('Energy (kcal)', true), row('Total Fat (g)', true), row('Saturated Fat (g)'), row('Trans Fat (g)'),
      row('Cholesterol (mg)'), row('Carbohydrate (g)', true), row('Total Sugars (g)'), row('Added Sugars (g)'),
      row('Protein (g)', true), row('Sodium (mg)', true),
    ],
  });
}

export const rowCells = (row: NutritionRow, columns: number): string[] =>
  row.full ? [row.label] : Array.from({ length: columns }, (_, i) => (i === 0 ? row.label : i === 1 ? row.value : row.more?.[i - 2]) ?? '');

/** How a pack-table row is drawn: an empty cell between two others joins the one on its left. */
export function tableCells(row: NutritionRow, columns: number): { text: string; span: number; bold: boolean; side?: string }[] {
  if (row.full) return [{ text: row.label, span: columns, bold: !!row.bold?.[0] }];
  const cells = rowCells(row, columns);
  const out: { text: string; span: number; bold: boolean; side?: string }[] = [];
  cells.forEach((text, i) => {
    // Name and value share one box, value at its right ("Serving size   10 g").
    if (row.join && i === 1) {
      out[0]!.span += 1;
      if (text.trim()) out[0]!.side = text;
      return;
    }
    const joins = i > 0 && !text.trim() && cells.slice(i + 1).some((later) => later.trim());
    if (joins) out[out.length - 1]!.span += 1;
    else out.push({ text, span: 1, bold: !!row.bold?.[i] });
  });
  return out;
}

/** undefined: leave as saved. null: remove it. Rows left completely blank are dropped. */
export function toNutrition(input: { nutrition?: Nutrition | null }): Nutrition | null | undefined {
  const value = input.nutrition;
  if (value === undefined || value === null) return value;
  if (typeof value !== 'object' || !Array.isArray(value.rows)) throw new Error('Nutrition info is not valid.');
  const table = value.style === 'table';
  const columns = table ? Number(value.columns ?? 2) : 2;
  if (!Number.isInteger(columns) || columns < 2 || columns > NUTRITION_LIMITS.columns) throw new Error(`A nutrition table has 2 to ${NUTRITION_LIMITS.columns} columns.`);

  const rows: NutritionRow[] = [];
  for (const raw of value.rows) {
    const full = table && !!raw?.full;
    const cells = rowCells({ label: raw?.label, value: raw?.value, more: Array.isArray(raw?.more) ? raw.more : [], full }, columns)
      .map((cell) => String(cell ?? '').trim());
    if (!cells.some(Boolean)) continue;
    const [label = '', second = '', ...more] = cells;
    if (full) {
      if (label.length > NUTRITION_LIMITS.line) throw new Error(`Full-width lines can be up to ${NUTRITION_LIMITS.line} characters.`);
    } else {
      // The simple list is name and value pairs; a pack table may have gaps.
      if (!table && !label) throw new Error(`Name the nutrition row with the value "${second}".`);
      if (!table && !second) throw new Error(`Enter a value for ${label}, or remove that nutrition row.`);
      if (label.length > NUTRITION_LIMITS.label) throw new Error(`Nutrient names can be up to ${NUTRITION_LIMITS.label} characters.`);
      if ([second, ...more].some((cell) => cell.length > NUTRITION_LIMITS.value)) throw new Error(`Nutrition values can be up to ${NUTRITION_LIMITS.value} characters.`);
    }
    const bold = cells.map((_, i) => !!raw?.bold?.[i]);
    rows.push({ label, value: second, ...(more.length ? { more } : {}), ...(bold.some(Boolean) ? { bold } : {}), ...(full ? { full } : {}), ...(table && !full && raw?.join ? { join: true } : {}) });
  }
  if (!rows.length) return null;
  if (rows.length > NUTRITION_LIMITS.rows) throw new Error(`Nutrition info can have up to ${NUTRITION_LIMITS.rows} rows.`);

  const basis = String(value.basis ?? '').trim();
  if (!basis && !table) throw new Error('Choose what the nutrition values are for, such as Per 100 g.');
  if (basis.length > NUTRITION_LIMITS.basis) throw new Error(`The nutrition heading can be up to ${NUTRITION_LIMITS.basis} characters.`);
  const note = table ? String(value.note ?? '').trim() : '';
  if (note.length > NUTRITION_LIMITS.note) throw new Error(`The footnote can be up to ${NUTRITION_LIMITS.note} characters.`);
  const result: Nutrition = { basis, rows, ...(table ? { style: 'table' as const, columns } : {}), ...(note ? { note } : {}), ...(table && value.tone === 'white' ? { tone: 'white' as const } : {}) };
  // The database caps this column at 8 KB.
  if (new TextEncoder().encode(JSON.stringify(result)).length > NUTRITION_LIMITS.bytes) throw new Error('This nutrition table is too large. Shorten some text or remove rows.');
  return result;
}

export const INGREDIENTS_LIMIT = 2000;

/** undefined: leave as saved. null or blank: remove them. Typed from the pack label, kept as written. */
export function toIngredients(input: { ingredients?: string | null }): string | null | undefined {
  const value = input.ingredients;
  if (value === undefined || value === null) return value;
  if (typeof value !== 'string') throw new Error('Ingredients are not valid.');
  const text = value.trim();
  if (text.length > INGREDIENTS_LIMIT) throw new Error(`Ingredients can be up to ${INGREDIENTS_LIMIT} characters.`);
  return text || null;
}
