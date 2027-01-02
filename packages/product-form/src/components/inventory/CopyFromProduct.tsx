'use client';

import { useEffect, useState } from 'react';
import type { CopySource } from '../../lib/copySource';

const FIELD_CLASS =
  'w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10';

// Fill category, brand, nutrition and ingredients from a sister product.
export function CopyFromProduct({ search, onPick }: {
  search: (query: string, signal: AbortSignal) => Promise<CopySource[]>;
  onPick: (source: CopySource) => void;
}) {
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ query: string; rows: CopySource[]; failed?: boolean } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const wanted = query.trim();

  useEffect(() => {
    if (wanted.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      search(wanted, controller.signal)
        .then((rows) => setFound({ query: wanted, rows }))
        .catch(() => { if (!controller.signal.aborted) setFound({ query: wanted, rows: [], failed: true }); });
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [wanted, search]);

  function pick(source: CopySource) {
    onPick(source);
    setQuery('');
    const has = [source.subCategoryId && 'category', source.brandId && 'brand', source.nutrition && 'nutrition', source.ingredients && 'ingredients'].filter(Boolean);
    const missing = [!source.subCategoryId && 'category', !source.brandId && 'brand', !source.nutrition && 'nutrition', !source.ingredients && 'ingredients'].filter(Boolean);
    setCopied(`From ${source.name}: copied ${has.join(', ') || 'nothing'}.${missing.length ? ` It has no ${missing.join(', ')}.` : ''} Check before adding.`);
  }

  const current = wanted.length >= 2 && found?.query === wanted ? found : null;
  return (
    <div>
      <input value={query} onChange={(e) => setQuery(e.target.value)} className={FIELD_CLASS}
        placeholder="Copy from a similar product — type its name" aria-label="Copy from a similar product" />
      {current && <ul className="mt-1 max-h-56 overflow-y-auto rounded-xl border border-border bg-card py-1">
        {current.rows.length === 0 && <li className="px-3 py-2 text-xs text-muted">{current.failed ? 'Could not search. Try again.' : 'No product with that name.'}</li>}
        {current.rows.map((row) => (
          <li key={row.id}>
            <button type="button" onClick={() => pick(row)} className="flex w-full flex-col items-start px-3 py-2 text-left hover:bg-accent">
              <span className="text-sm text-ink">{row.name}</span>
              <span className="text-xs text-muted">{[row.storeName, row.nutrition ? 'has nutrition' : 'no nutrition'].filter(Boolean).join(' · ')}</span>
            </button>
          </li>
        ))}
      </ul>}
      {copied && <p role="status" className="mt-1 text-xs text-muted">{copied}</p>}
    </div>
  );
}
