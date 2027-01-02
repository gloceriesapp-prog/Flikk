'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AddProductForm } from './AddProductForm';
import { ProductEditor } from './ProductEditor';
import { api, rupees, type CatalogueProduct, type Options } from './types';

// Live = what customers see in the app. Submissions waiting for admin, and
// ones admin turned down, have their own tabs.
const STATUS_TABS = [
  { key: '', label: 'Live' },
  { key: 'review', label: 'In review' },
  { key: 'rejected', label: 'Rejected' },
];

const field = 'h-11 w-full rounded-lg border border-line bg-surface px-3 outline-none focus:border-fg';

export function Catalogue() {
  const router = useRouter();
  const [options, setOptions] = useState<Options | null>(null);
  const [storeId, setStoreId] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<CatalogueProduct[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // Next page to fetch; a filter change bumps `request` so late replies are dropped.
  const nextPage = useRef(0);
  const request = useRef(0);
  const sentinel = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState<CatalogueProduct | 'new' | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    api<Options>('/api/options').then((o) => {
      setOptions(o);
      // The last store picked on this browser, if it still exists.
      let saved = '';
      try { saved = localStorage.getItem('catalogue.store') ?? ''; } catch { /* private mode */ }
      if (o.stores.some((s) => s.id === saved)) setStoreId(saved);
    }).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const hasMore = total === null || products.length < total;

  // Fetch the next page and append it (page 0 replaces the list).
  const loadMore = useCallback(() => {
    const id = request.current;
    const page = nextPage.current;
    setLoading(true);
    const params = new URLSearchParams({ store: storeId, category, status, q: query, page: String(page) });
    api<{ products: CatalogueProduct[]; total: number }>(`/api/products?${params}`)
      .then((d) => {
        if (id !== request.current) return;
        nextPage.current = page + 1;
        setProducts((list) => {
          if (page === 0) return d.products;
          const seen = new Set(list.map((p) => p.id));
          return [...list, ...d.products.filter((p) => !seen.has(p.id))];
        });
        setTotal(d.total);
        setError('');
      })
      .catch((e) => id === request.current && setError(e.message))
      .finally(() => id === request.current && setLoading(false));
  }, [storeId, category, status, query]);

  // Filters changed (or a save): start again from the top.
  const reload = useCallback(() => {
    request.current++;
    nextPage.current = 0;
    setTotal(null);
    loadMore();
  }, [loadMore]);
  useEffect(() => {
    // Start the fetch after the effect (same pattern as the login auto-send).
    Promise.resolve().then(reload);
  }, [reload]);

  // Load the next page when the end of the list scrolls into view.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || loading || total === null || !hasMore || error) return;
    const observer = new IntersectionObserver((entries) => entries[0].isIntersecting && loadMore(), { rootMargin: '600px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [loading, total, hasMore, error, loadMore]);

  function chooseStore(id: string) {
    setStoreId(id);
    try { localStorage.setItem('catalogue.store', id); } catch { /* private mode */ }
  }

  function saved(message: string) {
    setEditing(null);
    setToast(message);
    setTimeout(() => setToast(''), 4000);
    reload();
  }

  return (
    <div className="min-h-dvh pb-28 sm:pb-10">
      <header className="sticky top-0 z-20 border-b border-line bg-black">
        <div className="mx-auto max-w-7xl px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-lg font-semibold tracking-tight">Catalogue</h1>
              <p className="tabular text-xs text-muted">{total === null ? 'Loading…' : `${total} product${total === 1 ? '' : 's'}`}</p>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/bulk" className="flex h-10 items-center rounded-lg border border-line px-3 text-sm">Bulk</Link>
              <Link href="/affiliates" className="flex h-10 items-center rounded-lg border border-line px-3 text-sm">Affiliates</Link>
              <button onClick={() => setEditing('new')} disabled={!options}
                className="hidden h-10 rounded-lg bg-fg px-4 text-sm font-semibold text-black disabled:opacity-30 sm:block">
                Add product
              </button>
              <button onClick={() => fetch('/api/auth/logout', { method: 'POST' }).then(() => router.replace('/login'))}
                className="h-10 rounded-lg border border-line px-3 text-sm text-muted">Sign out</button>
            </div>
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,240px)_minmax(0,220px)_1fr]">
            <select value={storeId} onChange={(e) => chooseStore(e.target.value)} aria-label="Store" className={field}>
              <option value="">All stores</option>
              {options?.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category" className={field}>
              <option value="">All categories</option>
              {options?.categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" type="search" aria-label="Search" className={field} />
          </div>

          <div className="mt-3 flex gap-1 overflow-x-auto no-scrollbar" role="tablist">
            {STATUS_TABS.map((t) => (
              <button key={t.key} role="tab" aria-selected={status === t.key} onClick={() => setStatus(t.key)}
                className={`h-8 shrink-0 rounded-md px-3 text-sm ${status === t.key ? 'bg-raised font-medium text-fg' : 'text-muted'}`}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-4">
        {error && <p role="alert" className="mb-4 rounded-lg border border-danger/40 px-4 py-3 text-sm text-danger">{error}</p>}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {products.map((p) => <ProductCard key={p.id} product={p} onOpen={() => setEditing(p)} />)}
          {loading && Array.from({ length: products.length ? 2 : 8 }, (_, i) => <div key={`s${i}`} className="aspect-[10/17] rounded-lg bg-raised" />)}
        </div>
        <div ref={sentinel} aria-hidden className="h-px" />
        {error && products.length > 0 && (
          <button onClick={loadMore} className="mx-auto mt-4 block h-10 rounded-lg border border-line px-4 text-sm">Try again</button>
        )}
        {total === 0 && !loading && (
          <div className="py-20 text-center">
            <p className="font-medium">No products found</p>
            <p className="mt-1 text-sm text-muted">Change the filters or add a product.</p>
          </div>
        )}
      </main>

      {/* Phones: the main action sits within thumb reach. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-black px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:hidden">
        <button onClick={() => setEditing('new')} disabled={!options} className="h-12 w-full rounded-lg bg-fg font-semibold text-black disabled:opacity-30">
          Add product
        </button>
      </div>

      {editing === 'new' && options && (
        <AddProductForm options={options} defaultStoreId={storeId} onClose={() => setEditing(null)} onSaved={saved} />
      )}
      {editing && editing !== 'new' && options && (
        <ProductEditor product={editing} options={options} defaultStoreId={storeId}
          onClose={() => setEditing(null)} onSaved={saved} />
      )}
      {toast && (
        <div role="status" className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md rounded-lg border border-line bg-raised px-4 py-3 text-sm sm:bottom-6">{toast}</div>
      )}
    </div>
  );
}

function ProductCard({ product: p, onOpen }: { product: CatalogueProduct; onOpen: () => void }) {
  const off = p.mrp && p.mrp > p.finalPrice ? Math.round(((p.mrp - p.finalPrice) / p.mrp) * 100) : 0;
  const badge = p.status === 'pending' ? ['Awaiting approval', 'text-warn']
    : p.status === 'rejected' ? ['Rejected', 'text-danger']
    : p.pendingName || p.pendingPhotos ? ['Change in review', 'text-warn'] : null;
  return (
    <button onClick={onOpen} className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface text-left">
      <div className="relative aspect-[10/13] bg-white">
        {p.photos[0]
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={p.photos[0]} alt="" loading="lazy" className="h-full w-full object-contain" />
          : <span className="flex h-full items-center justify-center text-sm text-neutral-500">No photo</span>}
        {off > 0 && <span className="tabular absolute left-1.5 top-1.5 rounded bg-black px-1.5 py-0.5 text-[11px] font-semibold text-white">{off}% off</span>}
      </div>
      <div className="flex flex-1 flex-col p-2.5">
        {badge && <p className={`mb-1 text-[11px] font-medium ${badge[1]}`}>{badge[0]}</p>}
        <p className="line-clamp-2 text-sm font-medium leading-snug">{p.name}</p>
        <p className="mt-1 text-xs text-muted">
          {p.unitLabel}{p.packs.length > 1 && ` · ${p.packs.length} sizes`}
        </p>
        <p className="truncate text-xs text-muted">{p.storeName}</p>
        {p.rejectionReason && <p className="mt-1 line-clamp-3 text-xs text-danger">{p.rejectionReason}</p>}
        <div className="mt-auto flex items-baseline gap-1.5 pt-2">
          <span className="tabular text-sm font-semibold">{rupees(p.finalPrice)}</span>
          {p.mrp && p.mrp > p.finalPrice && <span className="tabular text-xs text-muted line-through">{rupees(p.mrp)}</span>}
        </div>
      </div>
    </button>
  );
}
