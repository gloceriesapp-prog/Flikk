'use client';

import { NUTRITION_BASES, NUTRITION_LIMITS, USUAL_NUTRIENTS, packTemplate, rowCells, toPackTable, toSimpleList, type Nutrition, type NutritionRow } from '@/lib/nutrition';
import { NutritionPreview } from './NutritionPreview';

const FIELD = 'h-9 rounded-lg border border-border bg-card px-3 text-sm text-ink';
const BUTTON = 'rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-ink disabled:opacity-40';
// Compact, so a three-column row fits the product form on one line.
const CELL = 'h-9 w-full min-w-0 rounded-lg border border-border bg-card px-2 text-sm text-ink';
const SMALL = 'h-7 w-6 shrink-0 rounded-md border border-border text-xs disabled:opacity-40';
const COLUMN_NAMES = ['Nutrient', 'Value', 'Column 3', 'Column 4'];

// The table on the customer's product page. Everything in it can be changed.
export function NutritionEditor({ value, onChange }: { value: Nutrition | null; onChange: (next: Nutrition | null) => void }) {
  const table = value?.style === 'table';
  const columns = table ? value?.columns ?? 2 : 2;
  const basis = value?.basis ?? NUTRITION_BASES[0]!;
  const rows = value?.rows ?? [];
  const custom = !NUTRITION_BASES.includes(basis);
  const patch = (change: Partial<Nutrition>) => onChange({ ...value, basis, rows, ...change });
  const setRows = (next: NutritionRow[]) => (next.length ? patch({ rows: next }) : onChange(null));
  const edit = (index: number, change: (row: NutritionRow) => NutritionRow) => setRows(rows.map((row, i) => (i === index ? change(row) : row)));
  const setCell = (row: NutritionRow, column: number, text: string): NutritionRow => {
    if (column === 0) return { ...row, label: text };
    if (column === 1) return { ...row, value: text };
    const more = Array.from({ length: Math.max(row.more?.length ?? 0, column - 1) }, (_, i) => row.more?.[i] ?? '');
    more[column - 2] = text;
    return { ...row, more };
  };
  const toggleBold = (row: NutritionRow, column: number): NutritionRow => {
    const bold = Array.from({ length: Math.max(row.bold?.length ?? 0, column + 1) }, (_, i) => !!row.bold?.[i]);
    bold[column] = !bold[column];
    return { ...row, bold };
  };
  const move = (index: number, by: -1 | 1) => {
    const next = [...rows];
    [next[index], next[index + by]] = [next[index + by]!, next[index]!];
    setRows(next);
  };
  const missing = USUAL_NUTRIENTS.filter((name) => !rows.some((row) => row.label.trim().toLowerCase() === name.toLowerCase()));
  const full = rows.length >= NUTRITION_LIMITS.rows;

  return (
    <div className="rounded-xl border border-border p-3">
      <p className="text-sm font-medium text-ink">Nutrition info</p>
      <p className="mt-0.5 text-xs text-muted">Shown under Product details. Enter only what is printed on the pack; no health claims.</p>

      {rows.length > 0 && <>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="text-xs font-medium text-muted" htmlFor="nutrition-style">Style</label>
          <select id="nutrition-style" className={FIELD} value={table ? 'table' : 'list'}
            onChange={(e) => onChange((e.target.value === 'table' ? toPackTable : toSimpleList)({ ...value, basis, rows }))}>
            <option value="list">Simple list</option>
            <option value="table">Pack table</option>
          </select>
          {table ? <>
            <label className="text-xs font-medium text-muted" htmlFor="nutrition-columns">Columns</label>
            <select id="nutrition-columns" className={FIELD} value={columns} onChange={(e) => patch({ columns: Number(e.target.value) })}>
              {[2, 3, 4].map((count) => <option key={count} value={count}>{count}</option>)}
            </select>
            <label className="text-xs font-medium text-muted" htmlFor="nutrition-tone">Colour</label>
            <select id="nutrition-tone" className={FIELD} value={value?.tone ?? 'gold'} onChange={(e) => patch({ tone: e.target.value === 'white' ? 'white' : undefined })}>
              <option value="gold">Pack gold</option>
              <option value="white">White</option>
            </select>
            <input aria-label="Nutrition heading" className={`${FIELD} min-w-0 flex-1`} maxLength={NUTRITION_LIMITS.basis} placeholder="Heading, e.g. Nutritional Information"
              value={basis} onChange={(e) => patch({ basis: e.target.value })} />
          </> : <>
            <label className="text-xs font-medium text-muted" htmlFor="nutrition-basis">Values are</label>
            <select id="nutrition-basis" className={FIELD} value={custom ? 'custom' : basis}
              onChange={(e) => patch({ basis: e.target.value === 'custom' ? '' : e.target.value })}>
              {NUTRITION_BASES.map((option) => <option key={option} value={option}>{option}</option>)}
              <option value="custom">Other (type it)</option>
            </select>
            {custom && <input aria-label="Nutrition heading" className={FIELD} maxLength={NUTRITION_LIMITS.basis} placeholder="Per 30 g"
              value={basis} onChange={(e) => patch({ basis: e.target.value })} />}
          </>}
        </div>
        {table && <p className="mt-2 text-xs text-muted">B makes a cell bold. ⇔ puts the name and value in one box, as on the serving size line. Delete rows that are not on the pack. Empty lines are not saved.</p>}
        <ul className="mt-3 flex flex-col gap-2">
          {rows.map((row, index) => {
            const isLine = table && !!row.full;
            return (
              <li key={index} className={`flex min-w-0 items-center gap-1 rounded-lg bg-bg p-1.5 ${columns > 3 ? 'flex-wrap' : ''}`}>
                {rowCells({ ...row, full: isLine }, columns).map((text, column) => (
                  <span key={column} className={`flex min-w-0 items-center gap-1 ${column === 0 ? (columns > 3 ? 'flex-[1_1_100%]' : 'flex-[2_1_0%]') : 'flex-[1_1_0%]'}`}>
                    <input aria-label={isLine ? `Line ${index + 1}` : `${COLUMN_NAMES[column]} ${index + 1}`}
                      className={`${CELL} ${row.bold?.[column] ? 'font-bold' : ''}`}
                      maxLength={isLine ? NUTRITION_LIMITS.line : column === 0 ? NUTRITION_LIMITS.label : NUTRITION_LIMITS.value}
                      placeholder={isLine ? 'e.g. [X] servings per container' : column < 2 ? COLUMN_NAMES[column] : ''}
                      value={text} onChange={(e) => edit(index, (current) => setCell(current, column, e.target.value))} />
                    <button type="button" aria-label={`Bold row ${index + 1} cell ${column + 1}`} aria-pressed={!!row.bold?.[column]}
                      className={`${SMALL} font-bold ${row.bold?.[column] ? 'bg-ink text-white' : 'text-ink'}`} onClick={() => edit(index, (current) => toggleBold(current, column))}>B</button>
                  </span>
                ))}
                {table && !isLine && <button type="button" aria-label={`Join name and value on row ${index + 1}`} title="Name and value in one box" aria-pressed={!!row.join}
                  className={`${SMALL} ${row.join ? 'bg-ink text-white' : 'text-ink'}`} onClick={() => edit(index, (current) => ({ ...current, join: !current.join }))}>⇔</button>}
                <button type="button" aria-label={`Move row ${index + 1} up`} className={`${SMALL} text-ink`} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
                <button type="button" aria-label={`Move row ${index + 1} down`} className={`${SMALL} text-ink`} disabled={index === rows.length - 1} onClick={() => move(index, 1)}>↓</button>
                <button type="button" aria-label={`Remove row ${index + 1}`} className={`${SMALL} text-ink`} onClick={() => setRows(rows.filter((_, i) => i !== index))}>✕</button>
              </li>
            );
          })}
        </ul>
        {table && <input aria-label="Footnote" className={`${FIELD} mt-2 w-full`} maxLength={NUTRITION_LIMITS.note}
          placeholder="Footnote under the table, e.g. what * and # mean" value={value?.note ?? ''} onChange={(e) => patch({ note: e.target.value })} />}
      </>}

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={BUTTON} disabled={full} onClick={() => setRows([...rows, { label: '', value: '' }])}>Add row</button>
        {table && <button type="button" className={BUTTON} disabled={full} onClick={() => setRows([...rows, { label: '', value: '', full: true }])}>Add full-width line</button>}
        {!table && missing.length > 0 && <button type="button" className={BUTTON} disabled={rows.length + missing.length > NUTRITION_LIMITS.rows}
          onClick={() => setRows([...rows, ...missing.map((label) => ({ label, value: '' }))])}>Add usual names</button>}
        {table && toPackTable({ ...value!, rows }).rows.length > rows.length && <button type="button" className={BUTTON} disabled={full}
          onClick={() => onChange(toPackTable({ ...value!, rows }))}>Add pack heading rows</button>}
        {rows.length === 0 && <button type="button" className={BUTTON} onClick={() => onChange(packTemplate())}>Start from pack layout</button>}
        {rows.length > 0 && <button type="button" className={BUTTON} onClick={() => onChange(null)}>Clear nutrition info</button>}
      </div>

      {value && rows.length > 0 && <NutritionPreview value={value} />}
    </div>
  );
}
