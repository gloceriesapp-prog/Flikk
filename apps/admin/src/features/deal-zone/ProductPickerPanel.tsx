'use client';

import { useEffect, useState } from 'react';
import { searchCatalogProducts } from './api';
import type { CatalogProductHit, DealZoneProductItem, DealZoneSectionDTO } from './types';

interface Props {
  section: DealZoneSectionDTO;
  busy: boolean;
  disabled?: boolean;
  onSave: (sectionId: string, items: DealZoneProductItem[]) => Promise<void>;
  onClose: () => void;
}

export function ProductPickerPanel({ section, busy, disabled = false, onSave, onClose }: Props) {
  const [items, setItems] = useState<DealZoneProductItem[]>(section.items);
  const [query, setQuery] = useState('');
  const [discountedOnly, setDiscountedOnly] = useState(true);
  const [results, setResults] = useState<CatalogProductHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setSearching(true);
      setError(null);
      searchCatalogProducts(query, discountedOnly)
        .then((rows) => { if (active) setResults(rows); })
        .catch((err: unknown) => {
          if (active) setError(err instanceof Error ? err.message : 'Search failed.');
        })
        .finally(() => { if (active) setSearching(false); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [query, discountedOnly]);

  function addProduct(hit: CatalogProductHit) {
    if (items.some((item) => item.productId === hit.id)) return;
    setItems((prev) => [
      ...prev,
      {
        productId: hit.id,
        name: hit.name,
        price: hit.price,
        originalPrice: hit.originalPrice,
        imageUrl: hit.imageUrl,
        priceHighlight: section.highlightPrice,
        promoTag: section.badgeLabel,
      },
    ]);
  }

  function removeProduct(productId: string) {
    setItems((prev) => prev.filter((item) => item.productId !== productId));
  }

  function moveItem(index: number, delta: -1 | 1) {
    setItems((prev) => {
      const next = index + delta;
      if (next < 0 || next >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(next, 0, moved);
      return copy;
    });
  }

  function patchItem(index: number, patch: Partial<DealZoneProductItem>) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-ink">Manage items · {section.title}</h2>
            <p className="text-xs text-muted">Search products, pin order, and toggle yellow price highlights.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-ink">
            Close
          </button>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-5 md:grid-cols-2">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products (min 2 chars)…"
                className="rounded-lg border border-border px-3 py-2 text-sm text-ink"
              />
              <label className="flex items-center gap-2 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={discountedOnly}
                  onChange={(e) => setDiscountedOnly(e.target.checked)}
                />
                Show discounted items only
              </label>
            </div>
            {error && <p className="text-xs text-danger">{error}</p>}
            <div className="flex max-h-[420px] flex-col gap-2 overflow-y-auto pr-1">
              {searching && <p className="text-xs text-muted">Searching…</p>}
              {!searching && results.length === 0 && <p className="text-xs text-muted">No matching products.</p>}
              {results.map((hit) => {
                const alreadyAdded = items.some((item) => item.productId === hit.id);
                return (
                  <div key={hit.id} className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{hit.name}</p>
                      <p className="text-xs text-muted">
                        ₹{hit.price}
                        {hit.originalPrice && hit.originalPrice > hit.price ? ` · MRP ₹${hit.originalPrice}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={alreadyAdded || disabled}
                      onClick={() => addProduct(hit)}
                      className="rounded-lg bg-brand px-2.5 py-1 text-xs font-semibold text-white disabled:bg-canvas disabled:text-muted"
                    >
                      {alreadyAdded ? 'Added' : '+ Add'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
              Curated items ({items.length})
            </h3>
            <div className="flex max-h-[460px] flex-col gap-2 overflow-y-auto pr-1">
              {items.length === 0 && (
                <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted">
                  No pinned products yet. Rule-based sections still fill automatically from live store deals.
                </p>
              )}
              {items.map((item, index) => (
                <div key={item.productId} className="flex flex-col gap-2 rounded-xl border border-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{item.name}</p>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => moveItem(index, -1)} className="rounded border border-border px-1.5 py-0.5 text-xs">↑</button>
                      <button type="button" onClick={() => moveItem(index, 1)} className="rounded border border-border px-1.5 py-0.5 text-xs">↓</button>
                      <button type="button" onClick={() => removeProduct(item.productId)} className="rounded border border-danger/40 px-1.5 py-0.5 text-xs text-danger">Remove</button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-1.5 text-xs text-muted">
                      <input
                        type="checkbox"
                        checked={item.priceHighlight}
                        onChange={(e) => patchItem(index, { priceHighlight: e.target.checked })}
                      />
                      Yellow price highlight
                    </label>
                    <input
                      value={item.promoTag ?? ''}
                      maxLength={40}
                      placeholder="Optional tag (e.g. Combo Deals)"
                      onChange={(e) => patchItem(index, { promoTag: e.target.value || null })}
                      className="flex-1 rounded border border-border px-2 py-1 text-xs text-ink"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-[10px] border border-border px-4 py-2 text-sm font-medium text-ink">
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || disabled}
            onClick={() => void onSave(section.id, items)}
            className="rounded-[10px] bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            {busy ? 'Saving…' : 'Save curated items'}
          </button>
        </div>
      </div>
    </div>
  );
}
