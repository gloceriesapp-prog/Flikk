'use client';

// Pending carts — customers who left items in their cart without ordering.
// The app reminds them by push at 24 h and again at 48 h (09:00–21:00 IST,
// only if promotional push is on). Placing an order removes the cart here.

import { RevealPhone } from '@/components/RevealPhone';
import { useCallback, useEffect, useState } from 'react';
import clsx from 'clsx';
import type { PendingCart } from '@/app/api/pending-carts/route';
import { formatPaise } from '@/lib/storeLedger';
import { cartStage } from '@/lib/pendingCarts';

const HOUR = 3600000;
function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}
function waited(iso: string): string {
  const hours = Math.floor((Date.now() - new Date(iso).getTime()) / HOUR);
  return hours < 1 ? 'under 1 h' : hours < 48 ? `${hours} h` : `${Math.floor(hours / 24)} days`;
}
export default function PendingCartsPage() {
  const [carts, setCarts] = useState<PendingCart[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch('/api/pending-carts', { cache: 'no-store' });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error ?? 'Could not load pending carts.');
      setCarts(body as PendingCart[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load pending carts.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { Promise.resolve().then(load); }, [load]);

  const total = carts.reduce((sum, cart) => sum + cart.estimatedPaise, 0);
  const reminded = carts.filter((cart) => cart.remindersSent > 0).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">Pending carts</h1>
          <p className="mt-1 text-sm text-muted">
            Items left in the cart without an order. Customers get a push at 24 h and 48 h (9 AM–9 PM).
          </p>
        </div>
        <button type="button" onClick={() => { setLoading(true); void load(); }} className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-accent">
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[['Carts waiting', String(carts.length)], ['Estimated value', formatPaise(total)], ['Reminded', String(reminded)]].map(([label, value]) => (
          <div key={label} className="card p-4">
            <p className="text-xs text-muted">{label}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-ink">{value}</p>
          </div>
        ))}
      </div>

      {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-danger">{error}</p>}

      <div className="card divide-y divide-border">
        {loading && <p className="p-4 text-sm text-muted">Loading…</p>}
        {!loading && carts.length === 0 && <p className="p-4 text-sm text-muted">No pending carts.</p>}
        {carts.map((cart) => {
          const stage = cartStage(cart);
          const expanded = open === cart.customerId;
          return (
            <div key={cart.customerId} className="p-4">
              <button type="button" onClick={() => setOpen(expanded ? null : cart.customerId)} aria-expanded={expanded} className="flex w-full flex-wrap items-start gap-3 text-left">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">{cart.customerName || 'Customer'}{cart.phone ? ` · ${cart.phone}` : ''}</p>
                  <p className="mt-1 text-xs text-muted">
                    {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'} · last changed {formatDate(cart.updatedAt)} ({waited(cart.updatedAt)} ago)
                    {cart.lastRemindedAt ? ` · reminded ${formatDate(cart.lastRemindedAt)}` : ''}
                  </p>
                </div>
                <span className="text-sm font-semibold tabular-nums text-ink">{formatPaise(cart.estimatedPaise)}</span>
                <span className={clsx('rounded-full px-2.5 py-1 text-xs font-semibold', stage.tone)}>{stage.label}</span>
              </button>
              {expanded && cart.phone && (
                <p className="mt-3 text-sm text-muted"><RevealPhone customerId={cart.customerId} masked={cart.phone} /></p>
              )}
              {expanded && (
                <ul className="mt-3 flex flex-col gap-1 rounded-2xl bg-[#F9FAFB] px-4 py-3 text-sm">
                  {cart.items.map((item) => (
                    <li key={item.name} className="flex justify-between gap-3">
                      <span className="text-ink">{item.quantity} × {item.name}</span>
                      <span className="tabular-nums text-muted">{formatPaise(item.pricePaise * item.quantity)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
