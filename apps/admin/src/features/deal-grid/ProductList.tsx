'use client';

import { useEffect, useState } from 'react';
import { DEAL_MAX_PRODUCTS, type DealProduct } from '../../../../../packages/home-content/dealGrid.js';
import { searchCatalogProducts } from '../deal-zone/api';
import type { CatalogProductHit } from '../deal-zone/types';
import { FIELD, LABEL } from '../home-fields/HomeFields';

// The products the tall card goes through, in order. Prices are not stored
// here: the app asks the server for them.
export function ProductList({ value, onChange }: { value: DealProduct[]; onChange: (next: DealProduct[]) => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CatalogProductHit[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (query.trim().length < 2) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      searchCatalogProducts(query, false)
        .then((rows) => { if (active) { setResults(rows); setError(''); } })
        .catch((err: Error) => { if (active) setError(err.message || 'Search failed.'); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [query]);

  const shown = query.trim().length < 2 ? [] : results.filter((hit) => !value.some((item) => item.id === hit.id));

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-medium text-ink">Products in the tall card ({value.length}/{DEAL_MAX_PRODUCTS})</p>
      {value.map((item, i) => (
        <div key={item.id} className="flex items-center gap-3 text-sm text-ink">
          <span className="flex-1">{i + 1}. {item.name}</span>
          <button type="button" className="text-xs text-red-600" onClick={() => onChange(value.filter((entry) => entry.id !== item.id))}>Remove</button>
        </div>
      ))}
      {value.length < DEAL_MAX_PRODUCTS && (
        <label className={LABEL}>Add a product
          <input className={FIELD} placeholder="Type two letters or more" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      )}
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
      {value.length < DEAL_MAX_PRODUCTS && shown.slice(0, 8).map((hit) => (
        <button key={hit.id} type="button" className="rounded-lg border border-border px-3 py-1.5 text-left text-sm text-ink"
          onClick={() => { onChange([...value, { id: hit.id, name: hit.name }]); setQuery(''); }}>
          {hit.name} · ₹{hit.price}
        </button>
      ))}
    </div>
  );
}
