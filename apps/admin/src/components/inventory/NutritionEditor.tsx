'use client';

import { NUTRITION_BASES, NUTRITION_LIMITS, USUAL_NUTRIENTS, type Nutrition, type NutritionRow } from '@/lib/nutrition';

const FIELD = 'h-9 rounded-lg border border-border bg-card px-3 text-sm text-ink';
const BUTTON = 'rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-ink disabled:opacity-40';

// The table on the customer's product page. Everything in it can be changed.
export function NutritionEditor({ value, onChange }: { value: Nutrition | null; onChange: (next: Nutrition | null) => void }) {
  const basis = value?.basis ?? NUTRITION_BASES[0]!;
  const rows = value?.rows ?? [];
  const custom = !NUTRITION_BASES.includes(basis);
  const setRows = (next: NutritionRow[]) => onChange(next.length ? { basis, rows: next } : null);
  const edit = (index: number, patch: Partial<NutritionRow>) => setRows(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const move = (index: number, by: -1 | 1) => {
    const next = [...rows];
    [next[index], next[index + by]] = [next[index + by]!, next[index]!];
    setRows(next);
  };
  const missing = USUAL_NUTRIENTS.filter((name) => !rows.some((row) => row.label.trim().toLowerCase() === name.toLowerCase()));

  return (
    <div className="rounded-xl border border-border p-3">
      <p className="text-sm font-medium text-ink">Nutrition info</p>
      <p className="mt-0.5 text-xs text-muted">Shown under Product details. Enter only what is printed on the pack; no health claims.</p>

      {rows.length > 0 && <>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="text-xs font-medium text-muted" htmlFor="nutrition-basis">Values are</label>
          <select id="nutrition-basis" className={FIELD} value={custom ? 'custom' : basis}
            onChange={(e) => onChange({ basis: e.target.value === 'custom' ? '' : e.target.value, rows })}>
            {NUTRITION_BASES.map((option) => <option key={option} value={option}>{option}</option>)}
            <option value="custom">Other (type it)</option>
          </select>
          {custom && <input aria-label="Nutrition heading" className={FIELD} maxLength={NUTRITION_LIMITS.basis} placeholder="Per 30 g"
            value={basis} onChange={(e) => onChange({ basis: e.target.value, rows })} />}
        </div>
        <ul className="mt-3 flex flex-col gap-2">
          {rows.map((row, index) => (
            <li key={index} className="flex items-center gap-2">
              <input aria-label={`Nutrient ${index + 1}`} className={`${FIELD} min-w-0 flex-1`} maxLength={NUTRITION_LIMITS.label}
                placeholder="Nutrient" value={row.label} onChange={(e) => edit(index, { label: e.target.value })} />
              <input aria-label={`Value ${index + 1}`} className={`${FIELD} w-28`} maxLength={NUTRITION_LIMITS.value}
                placeholder="Value and unit" value={row.value} onChange={(e) => edit(index, { value: e.target.value })} />
              <button type="button" aria-label={`Move row ${index + 1} up`} className={BUTTON} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
              <button type="button" aria-label={`Move row ${index + 1} down`} className={BUTTON} disabled={index === rows.length - 1} onClick={() => move(index, 1)}>↓</button>
              <button type="button" aria-label={`Remove row ${index + 1}`} className={BUTTON} onClick={() => setRows(rows.filter((_, i) => i !== index))}>✕</button>
            </li>
          ))}
        </ul>
      </>}

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={BUTTON} disabled={rows.length >= NUTRITION_LIMITS.rows}
          onClick={() => setRows([...rows, { label: '', value: '' }])}>Add row</button>
        {missing.length > 0 && <button type="button" className={BUTTON} disabled={rows.length + missing.length > NUTRITION_LIMITS.rows}
          onClick={() => setRows([...rows, ...missing.map((label) => ({ label, value: '' }))])}>Add usual names</button>}
        {rows.length > 0 && <button type="button" className={BUTTON} onClick={() => onChange(null)}>Clear nutrition info</button>}
      </div>
    </div>
  );
}
