'use client';

// New products waiting for approval: filter, page, select many, approve, reject
// with a reason, or edit one first (the inventory editor; it stays pending).
import { useCallback, useEffect, useState } from 'react';
import { ComparePanel } from './ComparePanel';
import { useSimilarProducts } from './useSimilarProducts';
import { warningFor } from '@/lib/productDuplicates';
import { saveProductHomeSections } from '@/components/home/HomeSectionChecklist';
import { EditProductModal } from '@/components/inventory/EditProductModal';
import type { StoreOption } from '@/lib/supabase/products';
import type { Product } from '@/lib/types';

type Loaded = { products: Product[]; total: number; pageSize: number; categories: string[]; editors: string[] };
const select = 'h-10 rounded-xl border border-border bg-canvas px-3 text-sm text-ink';
const thumb = (url: string) => url.replace(/-r\.webp$/, '-r.w160.webp');
const unit = (u: string) => (u === 'l' ? 'L' : u);
// Uploads sell at MRP. A store price set later, or a partner's, is shown too.
const price = (v: Product['variants'][number]) => (v.originalPrice === v.price ? `MRP ₹${v.price}`
  : `₹${v.price}${v.originalPrice != null ? ` · MRP ₹${v.originalPrice}` : ''}`);

export function ProductApprovalGrid({ stores, onChanged }: { stores: StoreOption[]; onChanged: () => void }) {
  const [filters, setFilters] = useState({ store: '', category: '', editor: '', page: 0 });
  const [data, setData] = useState<Loaded | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [reason, setReason] = useState<string | null>(null); // null = not rejecting
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [problems, setProblems] = useState<string[]>([]);
  const [editing, setEditing] = useState<Product | null>(null);
  const [comparing, setComparing] = useState<Product | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ ...filters, page: String(filters.page) });
    try {
      const response = await fetch(`/api/approvals/products/bulk?${params}`, { cache: 'no-store' });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'Could not load pending products.');
      // The last page emptied after approving: step back.
      if (!body.products.length && body.total && filters.page > 0) return setFilters(f => ({ ...f, page: f.page - 1 }));
      setData(body as Loaded); setPicked(new Set()); setError('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load pending products.'); }
  }, [filters]);

  useEffect(() => { Promise.resolve().then(load); }, [load]);

  const products = data?.products ?? [];
  const similar = useSimilarProducts(products.map(p => p.id));
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const filter = (key: 'store' | 'category' | 'editor', value: string) => setFilters(f => ({ ...f, [key]: value, page: 0 }));
  const toggle = (id: string) => setPicked(set => { const next = new Set(set); if (!next.delete(id)) next.add(id); return next; });

  async function decide(decision: 'approve' | 'reject') {
    if (busy || !picked.size) return;
    setBusy(true); setError(''); setProblems([]);
    try {
      const response = await fetch('/api/approvals/products/bulk', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [...picked], decision, reason }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'Could not update these products.');
      const names = new Map(products.map(p => [p.id, p.name]));
      setProblems((body.results as { id: string; problem: string | null }[]).filter(r => r.problem).map(r => `${names.get(r.id) ?? r.id}: ${r.problem}`));
      setReason(null);
      await load(); onChanged();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update these products.'); }
    finally { setBusy(false); }
  }

  async function saveEdits(updated: Product, homeKeys: string[] | null) {
    const res = await fetch(`/api/products/${updated.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updated) });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(body?.error ?? 'Could not save changes.');
    }
    if (homeKeys) await saveProductHomeSections(updated.id, homeKeys);
    setEditing(null);
    await load();
    await similar.reload();
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-2 text-xs font-semibold uppercase tracking-wide text-muted">New products · {data?.total ?? '…'}</p>
        <select className={select} aria-label="Store" value={filters.store} onChange={e => filter('store', e.target.value)}>
          <option value="">All stores</option>
          {stores.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className={select} aria-label="Category" value={filters.category} onChange={e => filter('category', e.target.value)}>
          <option value="">All categories</option>
          {data?.categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className={select} aria-label="Editor" value={filters.editor} onChange={e => filter('editor', e.target.value)}>
          <option value="">All editors</option>
          {data?.editors.map(e => <option key={e} value={e}>{e}</option>)}
        </select>
        <button type="button" onClick={() => { void load(); void similar.reload(); }} className="h-10 rounded-xl border border-border px-3 text-sm">Refresh</button>
      </div>

      {similar.note && <p role="status" className="text-sm text-amber-700">{similar.note}</p>}
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
      {problems.length > 0 && (
        <div role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-danger">
          <p className="font-semibold">{problems.length} could not be done:</p>
          <ul className="mt-1 list-disc pl-5">{problems.map(p => <li key={p}>{p}</li>)}</ul>
        </div>
      )}

      {products.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={picked.size === products.length} onChange={e => setPicked(new Set(e.target.checked ? products.map(p => p.id) : []))} />
            Select all on this page
          </label>
          <button type="button" disabled={busy || !picked.size} onClick={() => void decide('approve')}
            className="h-9 rounded-full bg-brand px-4 text-sm font-semibold text-white disabled:opacity-40">Approve {picked.size || ''}</button>
          {reason === null ? (
            <button type="button" disabled={busy || !picked.size} onClick={() => setReason('')}
              className="h-9 rounded-full border border-border px-4 text-sm font-semibold text-danger disabled:opacity-40">Reject…</button>
          ) : (
            <>
              <input autoFocus value={reason} maxLength={500} onChange={e => setReason(e.target.value)} placeholder="Why? The editor sees this." aria-label="Reason for rejecting" className={`${select} min-w-64`} />
              <button type="button" disabled={busy || !picked.size || !reason.trim()} onClick={() => void decide('reject')}
                className="h-9 rounded-full bg-danger px-4 text-sm font-semibold text-white disabled:opacity-40">Reject {picked.size || ''}</button>
              <button type="button" onClick={() => setReason(null)} className="h-9 px-2 text-sm text-muted">Cancel</button>
            </>
          )}
          {busy && <span role="status" className="text-sm text-muted">Saving…</span>}
        </div>
      )}

      {data && !products.length && <p className="py-6 text-center text-sm text-muted">No new products match.</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {products.map(p => {
          const matches = similar.matches[p.id] ?? [];
          const warning = warningFor(p, matches);
          return (
          <div key={p.id} className={`flex gap-3 rounded-2xl border p-3 ${warning?.blocked ? 'border-red-200 bg-red-50/40' : 'border-amber-100 bg-amber-50/40'}`}>
            <input type="checkbox" className="mt-1" checked={picked.has(p.id)} onChange={() => toggle(p.id)} aria-label={`Select ${p.name}`} />
            {p.imageUrl
              // eslint-disable-next-line @next/next/no-img-element -- the stored 160px copy
              ? <img src={thumb(p.imageUrl)} alt="" loading="lazy" className="h-20 w-16 shrink-0 rounded-xl bg-white object-contain" />
              : <span className="h-20 w-16 shrink-0 rounded-xl bg-accent" />}
            <div className="min-w-0 flex-1 text-xs text-muted">
              <p className="truncate text-sm font-semibold text-ink">{p.name}</p>
              {warning && <p className={`font-semibold ${warning.blocked ? 'text-danger' : 'text-amber-700'}`}>{warning.text}</p>}
              {p.variants.map(v => (
                <p key={v.id ?? `${v.quantity}${v.unitType}`} className="text-ink">
                  {v.quantity} {unit(v.unitType)} · {price(v)}{v.stockQuantity != null ? ` · stock ${v.stockQuantity}` : ''}
                  {v.stockDefaulted && <span className="font-semibold text-amber-700"> (default)</span>}
                </p>
              ))}
              <p className="truncate">{p.storeName}{p.imageUrl ? ` · ${1 + (p.extraImageUrls?.length ?? 0)} photo${p.extraImageUrls?.length ? 's' : ''}` : ''}</p>
              <p className="truncate">{p.submittedBy ?? 'Partner or admin'}</p>
              <button type="button" onClick={() => setEditing(p)} className="mt-1 font-semibold text-ink underline">Edit</button>
              {matches.length > 0 && <button type="button" onClick={() => setComparing(p)} className="ml-3 mt-1 font-semibold text-ink underline">Compare ({matches.length})</button>}
            </div>
          </div>
          );
        })}
      </div>

      {pages > 1 && (
        <div className="flex items-center gap-3 text-sm">
          <button type="button" disabled={filters.page === 0} onClick={() => setFilters(f => ({ ...f, page: f.page - 1 }))} className="h-9 rounded-full border border-border px-3 disabled:opacity-40">Previous</button>
          <span className="text-muted">Page {filters.page + 1} of {pages}</span>
          <button type="button" disabled={filters.page >= pages - 1} onClick={() => setFilters(f => ({ ...f, page: f.page + 1 }))} className="h-9 rounded-full border border-border px-3 disabled:opacity-40">Next</button>
        </div>
      )}

      {comparing && (
        <ComparePanel product={products.find(p => p.id === comparing.id) ?? comparing} matches={similar.matches[comparing.id] ?? []} mode="new" stores={stores}
          onClose={() => setComparing(null)} onDone={() => { void load(); void similar.reload(); onChanged(); }} />
      )}

      {editing && <EditProductModal product={editing} stores={stores} onClose={() => setEditing(null)} onSave={saveEdits} />}
    </div>
  );
}
