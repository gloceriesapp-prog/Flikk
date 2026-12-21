'use client';

import { useEffect, useState } from 'react';
import { confirmAction, toast } from '@/components/ui/Toast';

// Delivery SLA (backend jobs/orderSla.ts). Alert only records what it would
// cancel; Enforce cancels and refunds orders still at the store.
const FIELDS: [string, string][] = [
  ['no_rider_prompt_minutes', 'No rider: tell customer it is late (after accept)'],
  ['no_rider_cancel_minutes', 'No rider: cancel (after accept)'],
  ['rider_no_pickup_reassign_minutes', 'Rider not picked up: give to another rider'],
  ['rider_no_pickup_cancel_minutes', 'Rider not picked up: cancel (after first rider)'],
  ['delivery_overdue_alert_minutes', 'Picked up but late: alert admin (after promised time)'],
  ['final_pickup_cutoff_minutes', 'Not picked up at all: cancel (after order reached store or slot start)'],
];
const EVENT_LABELS: [string, string][] = [
  ['would_cancel', 'would cancel'], ['cancelled', 'cancelled'], ['prompted', 'delay messages'],
  ['reassigned', 'given to another rider'], ['would_reassign', 'would give to another rider'], ['overdue_alert', 'late after pickup'],
];

type Settings = Record<string, number | string | null>;

export function OrderSlaCard() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [last24h, setLast24h] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const apply = (data: { settings: Settings; last24h: Record<string, number> }) => {
    setSettings(data.settings); setLast24h(data.last24h);
    setDraft(Object.fromEntries([...FIELDS.map(([k]) => [k, String(data.settings[k] ?? '')]), ['sla_refund_days', String(data.settings.sla_refund_days ?? '')]]));
  };
  useEffect(() => {
    void fetch('/api/order-sla', { cache: 'no-store' }).then(async r => {
      const data = await r.json().catch(() => ({}));
      if (!r.ok) { setError(data.error ?? 'Could not load.'); return; }
      apply(data);
    }).catch(() => setError('Could not load.'));
  }, []);

  const save = async (body: Record<string, unknown>) => {
    setSaving(true); setError(null);
    try {
      const r = await fetch('/api/order-sla', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error ?? 'Could not save.');
      apply(data); toast.success('Delivery SLA saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
    } finally { setSaving(false); }
  };

  const setMode = async (mode: 'alert_only' | 'enforce') => {
    const ok = await confirmAction(mode === 'enforce'
      ? { title: 'Turn on automatic cancels?', message: 'Late orders that are still at the store will be cancelled and refunded automatically. Orders a rider has picked up are never cancelled.', confirmLabel: 'Enforce' }
      : { title: 'Switch to alert only?', message: 'Nothing will be cancelled automatically; late orders are only recorded.', confirmLabel: 'Alert only' });
    if (ok) await save({ sla_mode: mode });
  };

  const saveTimes = () => {
    const body: Record<string, number | null> = {};
    for (const [k] of FIELDS) body[k] = Number(draft[k]);
    body.sla_refund_days = draft.sla_refund_days?.trim() ? Number(draft.sla_refund_days) : null;
    void save(body);
  };

  const mode = settings?.sla_mode;
  return <section id="delivery-sla" className="card flex flex-col gap-4 p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-sm font-semibold text-ink">Late orders (delivery SLA)</h2>
        <p className="text-xs text-muted">Orders still at the store can be cancelled and refunded automatically. Picked-up orders are never cancelled; admin is alerted.</p>
        <p className="mt-1 text-xs text-muted">Last 24 h: {EVENT_LABELS.map(([k, l]) => `${last24h[k] ?? 0} ${l}`).join(' · ')}</p>
        {error && <p className="mt-1 text-xs text-danger">{error}</p>}
      </div>
      <div className="flex rounded-full border border-gray-200 p-0.5" role="group" aria-label="SLA mode">
        {(['alert_only', 'enforce'] as const).map(value => <button key={value} type="button" disabled={!settings || saving || mode === value}
          aria-pressed={mode === value} onClick={() => void setMode(value)}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold ${mode === value ? 'bg-ink text-white' : 'text-ink'} disabled:cursor-default`}>
          {value === 'enforce' ? 'Enforce' : 'Alert only'}
        </button>)}
      </div>
    </div>
    <div className="grid gap-2 sm:grid-cols-2">
      {FIELDS.map(([key, label]) => <label key={key} className="flex items-center justify-between gap-3 rounded-[10px] border border-border px-3 py-2 text-xs text-ink">
        <span>{label}</span>
        <span className="flex items-center gap-1"><input type="number" min={1} max={1440} value={draft[key] ?? ''} onChange={e => setDraft({ ...draft, [key]: e.target.value })}
          className="w-14 bg-transparent text-sm font-semibold text-ink outline-none" />min</span>
      </label>)}
      <label className="flex items-center justify-between gap-3 rounded-[10px] border border-border px-3 py-2 text-xs text-ink">
        <span>Refund reaches customer within (shown in the message; blank = no timeline)</span>
        <span className="flex items-center gap-1"><input type="number" min={1} max={60} value={draft.sla_refund_days ?? ''} onChange={e => setDraft({ ...draft, sla_refund_days: e.target.value })}
          className="w-14 bg-transparent text-sm font-semibold text-ink outline-none" />days</span>
      </label>
    </div>
    <button type="button" disabled={!settings || saving} onClick={saveTimes} className="ml-auto rounded-[10px] bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-40">Save SLA times</button>
  </section>;
}
