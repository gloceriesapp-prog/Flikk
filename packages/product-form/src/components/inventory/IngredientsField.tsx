'use client';

import { INGREDIENTS_LIMIT } from '../../lib/nutrition';

// The ingredient list on the customer's product page, shown as typed here.
export function IngredientsField({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  return (
    <div className="rounded-xl border border-border p-3">
      <label className="text-sm font-medium text-ink" htmlFor="product-ingredients">Ingredients</label>
      <p className="mt-0.5 text-xs text-muted">Shown under Product details. Copy them from the pack; leave empty if there are none.</p>
      <textarea id="product-ingredients" className="mt-2 min-h-[72px] w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-ink"
        maxLength={INGREDIENTS_LIMIT} placeholder="Wheat flour, sugar, salt" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
