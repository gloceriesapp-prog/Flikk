'use client';

// One affiliate: link + QR, funnel (clicks → signups → ordered), clicks per
// day, and the customers they brought. Orders count only when DELIVERED and
// placed after the customer joined through this link. Phones are masked;
// "Reveal" shows one number and is logged in admin_audit_log.

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowLeft } from '@/components/icons';
import { AffiliateQr } from '@/components/affiliates/AffiliateQr';
import { CopyLink } from '@/components/affiliates/CopyLink';
import { inr, KIND_LABEL, shortDate } from '@/components/affiliates/format';
import { confirmAction, toast } from '@/components/ui/Toast';

interface Detail {
  affiliate: { id: string; code: string; kind: string; name: string; phoneMasked: string; area: string | null; notes: string | null; status: string; createdAt: string; createdBy: string | null; link: string; qrLink: string };
  stats: { clicks: number; unique_visitors: number; leads: number; signups: number; ordered_customers: number; delivered_orders: number; delivered_amount: number };
  clicksByDay: { day: string; link: number; qr: number }[];
  customers: { userId: string; name: string | null; phoneMasked: string; joinedAt: string; deliveredOrders: number; deliveredAmount: number; lastDeliveredAt: string | null }[];
}

const pct = (n: number, d: number) => (d > 0 ? `${Math.round((n / d) * 100)}%` : '—');

export default function AffiliateDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    fetch(`/api/affiliates/${id}`)
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? 'Could not load the affiliate.');
        setData(body);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load the affiliate.'));
  }, [id]);
  useEffect(load, [load]);

  async function reveal(key: string, userId?: string) {
    const res = await fetch(`/api/affiliates/${id}/reveal`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(userId ? { userId } : {}) });
    const body = await res.json();
    if (!res.ok) return toast.error('Could not show the number', body.error);
    setRevealed((r) => ({ ...r, [key]: body.phone }));
  }

  async function toggleStatus() {
    if (!data) return;
    const pausing = data.affiliate.status === 'active';
    const ok = await confirmAction(pausing
      ? { title: 'Pause this link?', message: 'New visits and sign-ups won’t be counted. Existing customers stay linked. You can resume any time.', confirmLabel: 'Pause link', tone: 'danger' }
      : { title: 'Resume this link?', confirmLabel: 'Resume link' });
    if (!ok) return;
    setBusy(true);
    const res = await fetch(`/api/affiliates/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: pausing ? 'paused' : 'active' }) });
    setBusy(false);
    if (!res.ok) return toast.error('Could not update the link');
    toast.success(pausing ? 'Link paused' : 'Link resumed');
    load();
  }

  if (error) return <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>;
  if (!data) return <p className="text-sm text-muted">Loading…</p>;
  const { affiliate: a, stats: s } = data;

  return (
    <div className="flex flex-col gap-6">
      <Link href="/affiliates" className="flex items-center gap-1 text-sm text-muted hover:text-ink"><ArrowLeft size={16} /> All affiliates</Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">{a.name}</h1>
          <p className="text-sm text-muted">
            {KIND_LABEL[a.kind] ?? a.kind} · {revealed.self ?? a.phoneMasked}{' '}
            {!revealed.self && <button type="button" className="font-semibold text-brand hover:underline" onClick={() => reveal('self')}>Reveal</button>}
            {a.area ? ` · ${a.area}` : ''} · created {shortDate(a.createdAt)}
          </p>
          {a.notes && <p className="mt-1 text-sm text-ink-soft">{a.notes}</p>}
        </div>
        <div className="flex items-center gap-2">
          {a.status === 'active' ? <span className="rounded-full bg-success-soft px-3 py-1 text-xs font-semibold text-success">Active</span> : <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-muted">Paused</span>}
          <button type="button" className={`btn ${a.status === 'active' ? 'btn-secondary' : 'btn-primary'}`} disabled={busy} onClick={toggleStatus}>
            {a.status === 'active' ? 'Pause link' : 'Resume link'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Link clicks', value: s.clicks.toLocaleString('en-IN'), sub: `${s.unique_visitors} unique visitors` },
          { label: 'New customers signed up', value: s.signups.toLocaleString('en-IN'), sub: `${pct(s.signups, s.unique_visitors)} of visitors · ${s.leads} left a number` },
          { label: 'Customers with a delivered order', value: s.ordered_customers.toLocaleString('en-IN'), sub: `${pct(s.ordered_customers, s.signups)} of sign-ups · ${s.delivered_orders} orders` },
          { label: 'Delivered order value', value: inr(s.delivered_amount), sub: s.delivered_orders ? `avg ${inr(s.delivered_amount / s.delivered_orders)} per order` : 'Delivered orders only' },
        ].map((c) => (
          <div key={c.label} className="card p-5">
            <p className="text-xs text-muted">{c.label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{c.value}</p>
            <p className="mt-1 text-xs text-muted">{c.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="card p-5">
          <h2 className="mb-3 text-sm font-semibold text-ink">Clicks, last 30 days</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.clicksByDay} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--color-border)" />
                <XAxis dataKey="day" tickFormatter={(d: string) => d.slice(8)} tick={{ fontSize: 11 }} interval={2} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="link" name="Link" stackId="c" fill="var(--color-brand)" />
                <Bar dataKey="qr" name="QR scan" stackId="c" fill="var(--color-success)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card flex flex-col gap-4 p-5">
          <h2 className="text-sm font-semibold text-ink">Link & QR</h2>
          <CopyLink link={a.link} name={a.name} />
          <AffiliateQr url={a.qrLink} code={a.code} size={180} />
        </div>
      </div>

      <div className="overflow-x-auto card">
        <div className="flex items-center justify-between px-4 pt-4">
          <h2 className="text-sm font-semibold text-ink">Customers brought ({data.customers.length})</h2>
          <p className="text-xs text-muted">Delivered orders only</p>
        </div>
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs font-semibold text-muted">
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3 text-right">Delivered orders</th>
              <th className="px-4 py-3 text-right">Delivered ₹</th>
              <th className="px-4 py-3">Last delivered</th>
            </tr>
          </thead>
          <tbody>
            {data.customers.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-muted">No one has signed up through this link yet.</td></tr>}
            {data.customers.map((c) => (
              <tr key={c.userId} className="border-b border-border last:border-0">
                <td className="px-4 py-3"><Link href={`/customers/${c.userId}`} className="font-medium text-ink hover:underline">{c.name ?? 'No name yet'}</Link></td>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">
                  {revealed[c.userId] ?? c.phoneMasked}{' '}
                  {!revealed[c.userId] && <button type="button" className="font-sans font-semibold text-brand hover:underline" onClick={() => reveal(c.userId, c.userId)}>Reveal</button>}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-xs text-muted">{shortDate(c.joinedAt)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{c.deliveredOrders}</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums">{c.deliveredOrders ? inr(c.deliveredAmount) : <span className="font-normal text-muted">Not yet</span>}</td>
                <td className="whitespace-nowrap px-4 py-3 text-xs text-muted">{shortDate(c.lastDeliveredAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
