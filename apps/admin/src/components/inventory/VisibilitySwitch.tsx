'use client';

import { useState } from 'react';
import clsx from 'clsx';
import type { Product } from '@/lib/types';

// Live/Hidden switch for one product in the customer app.
export function VisibilitySwitch({ product, onChange }: { product: Product; onChange: (visible: boolean) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const live = product.customerVisible !== false;

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/products/${product.id}/visibility`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visible: !live }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? 'Could not change visibility.');
      onChange(json.customerVisible);
      if (!live && !json.customerVisible) setError('Needs a photo and a price to go live.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change visibility.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-0.5">
      <button
        type="button"
        role="switch"
        aria-checked={live}
        disabled={busy}
        onClick={toggle}
        title={live ? 'Live in the app — click to hide' : 'Hidden in the app — click to show'}
        className={clsx(
          'flex items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5 text-[11px] font-semibold transition disabled:opacity-50',
          live ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-muted',
        )}
      >
        <span className={clsx('relative h-4 w-7 rounded-full transition', live ? 'bg-emerald-500' : 'bg-gray-300')}>
          <span className={clsx('absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all', live ? 'left-3.5' : 'left-0.5')} />
        </span>
        {live ? 'Live' : 'Hidden'}
      </button>
      {error && <span className="max-w-[140px] text-right text-[10px] text-red-600">{error}</span>}
    </div>
  );
}
