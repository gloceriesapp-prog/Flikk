'use client';

import { useState } from 'react';
import type { HomeTab } from '@/lib/types';

type Option = { id: string; label: string };
const INPUT = 'rounded-xl border border-border bg-white px-3 py-2 text-sm text-ink';

/** Presentation settings belong to the shortcut, not the catalogue taxonomy. */
export function QuickCategorySettings({ tab, categories, subcategories, onSaved }: {
  tab: HomeTab;
  categories: Option[];
  subcategories: Option[];
  onSaved: (tab: HomeTab) => void;
}) {
  const [destination, setDestination] = useState(tab.quickCategoryId ? `category:${tab.quickCategoryId}` : tab.quickSubcategoryId ? `subcategory:${tab.quickSubcategoryId}` : 'tab');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true); setError(null); setMessage(null);
    try {
      const [type, id] = destination.split(':');
      const response = await fetch(`/api/home-tabs/${tab.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: tab.name, sortOrder: tab.sortOrder, isActive: tab.isActive,
          quickCategoryId: type === 'category' ? id : null,
          quickSubcategoryId: type === 'subcategory' ? id : null }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'Could not save Quick category.');
      onSaved(body as HomeTab); setMessage('Quick category saved.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save Quick category.'); }
    finally { setBusy(false); }
  }

  return <section className="mb-5 rounded-2xl border border-border bg-[#F9FAFB] p-4" aria-labelledby="quick-category-settings">
    <h2 id="quick-category-settings" className="text-sm font-semibold text-ink">Home Quick category</h2>
    <p className="mb-4 mt-1 text-xs text-muted">Choose where this card takes the customer. Show, hide and order it in the list on the left.</p>
    <fieldset disabled={busy} className="grid gap-3 disabled:opacity-60 sm:grid-cols-2">
      <label className="flex flex-col gap-1 text-xs font-medium text-ink sm:col-span-2">When the customer taps this card
        <select value={destination} onChange={event => setDestination(event.target.value)} className={INPUT}>
          <option value="tab">Open this Home category — use its sections and ads</option>
          <optgroup label="Existing catalogue categories">{categories.map(option => <option key={option.id} value={`category:${option.id}`}>{option.label}</option>)}</optgroup>
          <optgroup label="Existing subcategories">{subcategories.map(option => <option key={option.id} value={`subcategory:${option.id}`}>{option.label}</option>)}</optgroup>
        </select>
      </label>
      <button type="button" onClick={() => void save()} className="min-h-11 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white sm:col-span-2">{busy ? 'Saving…' : 'Save Quick category'}</button>
    </fieldset>
    {message && <p role="status" className="mt-2 text-sm text-success">{message}</p>}
    {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
  </section>;
}
