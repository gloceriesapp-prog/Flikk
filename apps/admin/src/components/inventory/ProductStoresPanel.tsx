'use client';

import { useState } from 'react';
import { toast } from '@/components/ui/Toast';
import type { StoreOption } from '@/lib/supabase/products';
import type { StoreCopyResult } from '@/app/api/products/[id]/stores/route';

const SKIP_REASON: Record<StoreCopyResult['skipped'][number]['reason'], string> = {
  already_here: 'it is this product\'s store',
  store_not_found: 'store not found',
  same_name_exists: 'already has a product with this name',
};

// "Also sell in": copies this product into other stores (one product row per
// store, its own stock, starting at 0). Shown for a saved product only.
export function ProductStoresPanel({ productId, currentStoreId, stores }: { productId: string; currentStoreId: string; stores: StoreOption[] }) {
  const others = stores.filter(s => s.id !== currentStoreId);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const name = (id: string) => stores.find(s => s.id === id)?.name ?? 'A store';

  const add = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/products/${productId}/stores`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ storeIds: picked }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Could not add the product to those stores.');
      const result = data as StoreCopyResult;
      if (result.created.length) toast.success(`Added to ${result.created.map(c => name(c.storeId)).join(', ')}. Stock starts at 0: set it for each store.`);
      for (const s of result.skipped) toast.error(`${name(s.storeId)} skipped: ${SKIP_REASON[s.reason]}.`);
      setPicked([]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not add the product to those stores.');
    } finally { setBusy(false); }
  };

  if (!others.length) return null;
  return <section className="flex flex-col gap-2 rounded-xl border border-border p-3" aria-label="Also sell in">
    <div>
      <h3 className="text-sm font-semibold text-ink">Also sell in</h3>
      <p className="text-xs text-muted">Adds a copy to each store you pick: same details, photos, prices and packs. Each store keeps its own stock, starting at 0.</p>
    </div>
    <div className="flex flex-col gap-1">
      {others.map(s => <label key={s.id} className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={picked.includes(s.id)} disabled={busy}
          onChange={e => setPicked(e.target.checked ? [...picked, s.id] : picked.filter(id => id !== s.id))} />
        {s.name} <span className="text-xs text-muted">— {s.district}</span>
      </label>)}
    </div>
    <button type="button" disabled={!picked.length || busy} onClick={() => void add()}
      className="self-start rounded-[10px] bg-brand px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40">
      {busy ? 'Adding…' : picked.length ? `Add to ${picked.length} store${picked.length === 1 ? '' : 's'}` : 'Add to stores'}
    </button>
  </section>;
}
