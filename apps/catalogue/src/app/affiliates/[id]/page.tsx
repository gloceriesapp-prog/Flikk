'use client';

// One affiliate: link + QR, funnel (clicks → signups → ordered), clicks per
// day, and the customers they brought. Orders count only when DELIVERED and
// placed after the customer joined through this link. Phones are masked;
// "Reveal" shows one number and is logged in admin_audit_log.
import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/components/types';
import { AffiliateShare, KIND_LABEL, inr, shortDate } from '@/components/affiliates/AffiliateShare';

interface Detail {
  affiliate: { id: string; code: string; kind: string; name: string; phoneMasked: string; area: string | null; notes: string | null; status: string; createdAt: string; link: string; qrLink: string };
  stats: { clicks: number; unique_visitors: number; leads: number; signups: number; ordered_customers: number; delivered_orders: number; delivered_amount: number };
  clicksByDay: { day: string; link: number; qr: number }[];
  customers: { userId: string; name: string | null; phoneMasked: string; joinedAt: string; deliveredOrders: number; deliveredAmount: number; lastDeliveredAt: string | null }[];
}

const pct = (n: number, d: number) => (d > 0 ? `${Math.round((n / d) * 100)}%` : '—');

export default function AffiliateDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [confirmPause, setConfirmPause] = useState(false);
  const [toast, setToast] = useState('');

  const load = useCallback(() => {
    api<Detail>(`/api/affiliates/${id}`).then(setData).catch((e: Error) => setError(e.message));
  }, [id]);
  useEffect(load, [load]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3000); return () => clearTimeout(t); }, [toast]);

  async function reveal(key: string, userId?: string) {
    try {
      const r = await api<{ phone: string }>(`/api/affiliates/${id}/reveal`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(userId ? { userId } : {}) });
      setRevealed((v) => ({ ...v, [key]: r.phone }));
    } catch (e) { setToast((e as Error).message); }
  }

  async function setStatus(next: 'active' | 'paused') {
    setBusy(true);
    try {
      await api(`/api/affiliates/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: next }) });
      setToast(next === 'paused' ? 'Link paused' : 'Link resumed');
      setConfirmPause(false);
      load();
    } catch (e) { setToast((e as Error).message); } finally { setBusy(false); }
  }

  const back = <Link href="/affiliates" className="text-xs text-muted">← All affiliates</Link>;
  if (error) return <main className="mx-auto max-w-7xl p-4">{back}<p role="alert" className="mt-4 rounded-lg border border-danger/40 px-4 py-3 text-sm text-danger">{error}</p></main>;
  if (!data) return <main className="mx-auto max-w-7xl p-4">{back}<p className="mt-4 text-sm text-muted">Loading…</p></main>;
  const { affiliate: a, stats: s } = data;
  const peak = Math.max(1, ...data.clicksByDay.map((d) => d.link + d.qr));
  const revealBtn = 'ml-1 text-xs font-semibold underline underline-offset-2';

  return (
    <div className="min-h-dvh pb-10">
      <header className="sticky top-0 z-20 border-b border-line bg-black">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3">
          <div className="min-w-0">
            {back}
            <h1 className="truncate text-lg font-semibold tracking-tight">{a.name}</h1>
            <p className="text-xs text-muted">
              {KIND_LABEL[a.kind] ?? a.kind} · <span className="font-mono">{revealed.self ?? a.phoneMasked}</span>
              {!revealed.self && <button type="button" onClick={() => reveal('self')} className={revealBtn}>Reveal</button>}
              {a.area ? ` · ${a.area}` : ''} · created {shortDate(a.createdAt)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`rounded-full border px-3 py-1 text-xs font-medium ${a.status === 'active' ? 'border-emerald-500/40 text-emerald-400' : 'border-line text-muted'}`}>
              {a.status === 'active' ? 'Active' : 'Paused'}
            </span>
            {a.status === 'active'
              ? <button type="button" disabled={busy} onClick={() => setConfirmPause(true)} className="h-10 rounded-lg border border-line px-3 text-sm disabled:opacity-30">Pause link</button>
              : <button type="button" disabled={busy} onClick={() => setStatus('active')} className="h-10 rounded-lg bg-fg px-3 text-sm font-semibold text-black disabled:opacity-30">Resume link</button>}
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4">
        {a.notes && <p className="text-sm text-muted">{a.notes}</p>}
        {confirmPause && (
          <div role="alertdialog" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warn/40 px-4 py-3 text-sm">
            <span>Pause this link? New visits and sign-ups won’t be counted. Existing customers stay linked.</span>
            <span className="flex gap-2">
              <button type="button" onClick={() => setConfirmPause(false)} className="h-9 rounded-lg border border-line px-3">Cancel</button>
              <button type="button" disabled={busy} onClick={() => setStatus('paused')} className="h-9 rounded-lg bg-danger px-3 font-semibold text-black disabled:opacity-30">Pause link</button>
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          {[
            ['Link clicks', s.clicks.toLocaleString('en-IN'), `${s.unique_visitors} unique visitors`],
            ['New customers signed up', s.signups.toLocaleString('en-IN'), `${pct(s.signups, s.unique_visitors)} of visitors · ${s.leads} left a number`],
            ['Customers with a delivered order', s.ordered_customers.toLocaleString('en-IN'), `${pct(s.ordered_customers, s.signups)} of sign-ups · ${s.delivered_orders} orders`],
            ['Delivered order value', inr(s.delivered_amount), s.delivered_orders ? `avg ${inr(Math.round((s.delivered_amount / s.delivered_orders) * 100) / 100)} per order` : 'Delivered orders only'],
          ].map(([label, value, sub]) => (
            <div key={label} className="rounded-lg border border-line bg-surface p-4">
              <p className="text-xs text-muted">{label}</p>
              <p className="tabular mt-1 text-2xl font-semibold">{value}</p>
              <p className="mt-1 text-xs text-muted">{sub}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="rounded-lg border border-line bg-surface p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Clicks, last 30 days</h2>
              <p className="flex gap-3 text-xs text-muted">
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-fg" />Link</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-emerald-400" />QR scan</span>
              </p>
            </div>
            <div className="flex h-48 items-end gap-[3px]" role="img" aria-label={`Clicks per day, peak ${peak}`}>
              {data.clicksByDay.map((d) => (
                <div key={d.day} title={`${d.day}: ${d.link} link, ${d.qr} QR`} className="flex h-full flex-1 flex-col justify-end">
                  <div className="bg-emerald-400" style={{ height: `${(d.qr / peak) * 100}%` }} />
                  <div className="rounded-t-sm bg-fg" style={{ height: `${(d.link / peak) * 100}%` }} />
                </div>
              ))}
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-muted">
              <span>{shortDate(`${data.clicksByDay[0]?.day}T12:00:00+05:30`)}</span><span>Today · peak {peak}/day</span>
            </div>
          </section>
          <section className="rounded-lg border border-line bg-surface p-4">
            <h2 className="mb-3 text-sm font-semibold">Link & QR</h2>
            <AffiliateShare link={a.link} qrLink={a.qrLink} code={a.code} name={a.name} onCopied={setToast} />
          </section>
        </div>

        <section className="overflow-hidden rounded-lg border border-line">
          <div className="flex items-center justify-between bg-surface px-4 py-3">
            <h2 className="text-sm font-semibold">Customers brought ({data.customers.length})</h2>
            <p className="text-xs text-muted">Delivered orders only</p>
          </div>
          {data.customers.length === 0 && <p className="border-t border-line px-4 py-6 text-sm text-muted">No one has signed up through this link yet.</p>}
          {data.customers.map((c) => (
            <div key={c.userId} className="grid grid-cols-2 gap-x-3 gap-y-1 border-t border-line px-4 py-3 text-sm md:grid-cols-[1.5fr_1.5fr_1fr_1fr_1fr_1fr] md:items-center">
              <span className="font-medium">{c.name ?? 'No name yet'}</span>
              <span className="text-right font-mono text-xs md:text-left">
                {revealed[c.userId] ?? c.phoneMasked}
                {!revealed[c.userId] && <button type="button" onClick={() => reveal(c.userId, c.userId)} className={`${revealBtn} font-sans`}>Reveal</button>}
              </span>
              <span className="text-xs text-muted">Joined {shortDate(c.joinedAt)}</span>
              <span className="tabular text-right text-xs md:text-sm">{c.deliveredOrders} delivered</span>
              <span className="tabular font-semibold md:text-right">{c.deliveredOrders ? inr(c.deliveredAmount) : <span className="font-normal text-muted">Not yet</span>}</span>
              <span className="text-right text-xs text-muted">{c.lastDeliveredAt ? `Last ${shortDate(c.lastDeliveredAt)}` : ''}</span>
            </div>
          ))}
        </section>
      </main>
      {toast && <div role="status" className="fixed inset-x-4 bottom-6 z-50 mx-auto max-w-md rounded-lg border border-line bg-raised px-4 py-3 text-sm">{toast}</div>}
    </div>
  );
}
