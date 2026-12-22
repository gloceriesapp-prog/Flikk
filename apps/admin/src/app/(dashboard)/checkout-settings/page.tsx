'use client';

// Checkout settings: which payment methods customers can use and the
// platform-wide minimum order value. Backed by platform_settings (migration
// 117) via app/api/checkout-settings/route.ts; the backend reads the row on
// every checkout, so a save applies to the next order. The backend env stays
// a hard kill: online payment also needs Razorpay keys on the server.

import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toast';

const inputClass = 'w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10';

interface HistoryRow {
  id: string;
  detail: { from?: Record<string, unknown>; to?: Record<string, unknown> };
  adminEmail: string;
  createdAt: string;
}

interface Settings {
  codEnabled: boolean;
  onlinePaymentsEnabled: boolean;
  minOrderValue: number;
  codMaxOrderValue: number;
  codMaxOpenOrders: number;
  history: HistoryRow[];
}

function describe(values: Record<string, unknown> | undefined): string {
  if (!values) return '';
  // COD limit changes are logged under the same action with their own keys.
  if (values.cod_max_order_paise !== undefined) {
    return `COD cap ₹${Number(values.cod_max_order_paise) / 100 || 'none'}, open COD orders ${Number(values.cod_max_open_orders) || 'unlimited'}`;
  }
  return [
    `COD ${values.cod_enabled ? 'on' : 'off'}`,
    `online ${values.online_payments_enabled ? 'on' : 'off'}`,
    `minimum ₹${Number(values.min_order_value ?? 0)}`,
  ].join(', ');
}

export default function CheckoutSettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [draft, setDraft] = useState<{ cod: boolean; online: boolean; min: string; codMax: string; codOpen: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/checkout-settings');
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Could not load checkout settings.');
      setSettings(body);
      setDraft({ cod: body.codEnabled, online: body.onlinePaymentsEnabled, min: String(body.minOrderValue), codMax: String(body.codMaxOrderValue), codOpen: String(body.codMaxOpenOrders) });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load checkout settings.');
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  async function save() {
    if (!draft) return;
    const min = Number(draft.min);
    if (draft.min.trim() === '' || !Number.isFinite(min) || min < 0) {
      setError('Enter a minimum order value of 0 or more (0 = no minimum).');
      return;
    }
    const codMax = Number(draft.codMax);
    const codOpen = Number(draft.codOpen);
    if (draft.codMax.trim() === '' || !Number.isFinite(codMax) || codMax < 0 || draft.codOpen.trim() === '' || !Number.isInteger(codOpen) || codOpen < 0 || codOpen > 20) {
      setError('Enter a COD order limit of 0 or more and 0 to 20 open COD orders (0 = no limit).');
      return;
    }
    if (!draft.cod && !draft.online) {
      setError('Keep at least one payment method on.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/checkout-settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codEnabled: draft.cod, onlinePaymentsEnabled: draft.online, minOrderValue: min, codMaxOrderValue: codMax, codMaxOpenOrders: codOpen }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? 'Could not save checkout settings.');
      toast.success('Checkout settings saved.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save checkout settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="page-title">Checkout settings</h1>
        <p className="text-sm text-muted">Payment methods customers can choose and the minimum order value. Changes apply to the next checkout.</p>
      </div>
      {error && <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}
      {!settings || !draft ? (
        !error && <p className="text-sm text-muted">Loading…</p>
      ) : (
        <>
          <div className="card p-5">
            <h2 className="mb-3 text-sm font-semibold text-ink">Payment methods</h2>
            <div className="flex flex-col gap-3">
              <label className="flex items-center gap-2 text-sm font-medium text-ink">
                <input type="checkbox" checked={draft.cod} onChange={(e) => setDraft({ ...draft, cod: e.target.checked })} className="h-4 w-4 rounded border-border" />
                Cash on delivery
              </label>
              <label className="flex items-center gap-2 text-sm font-medium text-ink">
                <input type="checkbox" checked={draft.online} onChange={(e) => setDraft({ ...draft, online: e.target.checked })} className="h-4 w-4 rounded border-border" />
                Online payment (UPI, cards, netbanking)
              </label>
              <p className="text-xs text-muted">
                A switched-off method disappears from the customer app and new orders with it are refused. Payments already started still settle and refund normally.
                Online payment also needs the Razorpay keys on the server; the server can force either method off with COD_DISABLED / ONLINE_PAYMENTS_DISABLED.
              </p>
            </div>
            <h2 className="mb-3 mt-6 text-sm font-semibold text-ink">Minimum order value</h2>
            <div className="max-w-xs">
              <label htmlFor="min-order" className="mb-1.5 block text-xs font-medium text-muted">Item subtotal in ₹, before delivery fee and coupons (0 = no minimum)</label>
              <input id="min-order" type="number" min={0} step="0.01" value={draft.min} onChange={(e) => setDraft({ ...draft, min: e.target.value })} className={inputClass} />
            </div>
            <p className="mt-2 text-xs text-muted">The customer cart shows how much more to add, and the server refuses orders below it.</p>
            <h2 className="mb-3 mt-6 text-sm font-semibold text-ink">Cash on delivery limits</h2>
            <div className="grid max-w-lg grid-cols-2 gap-3">
              <div>
                <label htmlFor="cod-max" className="mb-1.5 block text-xs font-medium text-muted">Largest COD order in ₹, total to pay (0 = no limit)</label>
                <input id="cod-max" type="number" min={0} step="1" value={draft.codMax} onChange={(e) => setDraft({ ...draft, codMax: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label htmlFor="cod-open" className="mb-1.5 block text-xs font-medium text-muted">COD orders one customer can have open (0 = no limit)</label>
                <input id="cod-open" type="number" min={0} max={20} step="1" value={draft.codOpen} onChange={(e) => setDraft({ ...draft, codOpen: e.target.value })} className={inputClass} />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">A multi-shop order counts once. Over a limit, the customer is asked to pay online.</p>
            <div className="mt-4 flex items-center gap-3">
              <button type="button" onClick={() => void save()} disabled={saving} className="rounded-[10px] bg-brand px-5 py-2 text-sm font-medium text-white disabled:opacity-40 hover:bg-brand-strong">
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>

          <div className="card p-5">
            <h2 className="mb-3 text-sm font-semibold text-ink">Recent changes</h2>
            {settings.history.length === 0 ? (
              <p className="text-sm text-muted">No changes recorded yet.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {settings.history.map((h) => (
                  <li key={h.id} className="text-xs text-muted">
                    {new Date(h.createdAt).toLocaleString('en-IN')} · {h.adminEmail} · {describe(h.detail.from)} → {describe(h.detail.to)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
