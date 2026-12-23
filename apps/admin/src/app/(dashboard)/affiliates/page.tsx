'use client';

// Marketing → Affiliates. Each affiliate (rider, promoter, shop) gets one
// unique link https://www.gloceries.com/r/<CODE> and a QR code. Counts come
// from the affiliate_stats view: website clicks, new customers who signed up
// with the number they left on the link page, and DELIVERED orders only.

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, Search, X } from '@/components/icons';
import { AffiliateQr } from '@/components/affiliates/AffiliateQr';
import { CopyLink } from '@/components/affiliates/CopyLink';
import { inr, KIND_LABEL } from '@/components/affiliates/format';

interface Stats { clicks: number; unique_visitors: number; leads: number; signups: number; ordered_customers: number; delivered_orders: number; delivered_amount: number }
interface Affiliate { id: string; code: string; kind: string; name: string; phoneMasked: string; area: string | null; status: string; createdAt: string; link: string; qrLink: string; stats: Stats }
interface Created { id: string; code: string; link: string; qrLink: string; name: string }

export default function AffiliatesPage() {
  const [rows, setRows] = useState<Affiliate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('all');
  const [status, setStatus] = useState('all');
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);

  const load = useCallback(() => {
    fetch('/api/affiliates')
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? 'Could not load affiliates.');
        setRows(body.affiliates);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load affiliates.'));
  }, []);
  useEffect(load, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (rows ?? []).filter((a) =>
      (kind === 'all' || a.kind === kind) &&
      (status === 'all' || a.status === status) &&
      (!q || a.name.toLowerCase().includes(q) || a.code.toLowerCase().includes(q) || (a.area ?? '').toLowerCase().includes(q)));
  }, [rows, query, kind, status]);

  const totals = useMemo(() => filtered.reduce((t, a) => ({
    clicks: t.clicks + a.stats.clicks, signups: t.signups + a.stats.signups,
    ordered: t.ordered + a.stats.ordered_customers, amount: t.amount + a.stats.delivered_amount,
  }), { clicks: 0, signups: 0, ordered: 0, amount: 0 }), [filtered]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Affiliates</h1>
          <p className="text-sm text-muted">Unique links and QR codes for riders, promoters and shops. Orders count only when delivered.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => { setCreated(null); setCreating(true); }}>
          <Plus size={16} /> New affiliate
        </button>
      </div>

      {error && <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Link clicks', value: totals.clicks.toLocaleString('en-IN') },
          { label: 'New customers signed up', value: totals.signups.toLocaleString('en-IN') },
          { label: 'Customers with a delivered order', value: totals.ordered.toLocaleString('en-IN') },
          { label: 'Delivered order value', value: inr(totals.amount) },
        ].map((s) => (
          <div key={s.label} className="card p-5">
            <p className="text-xs text-muted">{s.label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{rows ? s.value : '—'}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-56 flex-1">
          <span className="sr-only">Search affiliates</span>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, code or area" className="w-full rounded-xl border border-border py-2 pl-9 pr-3 text-sm" />
        </label>
        <select aria-label="Type" value={kind} onChange={(e) => setKind(e.target.value)} className="rounded-xl border border-border px-3 py-2 text-sm">
          <option value="all">All types</option>
          {Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-xl border border-border px-3 py-2 text-sm">
          <option value="all">Active & paused</option>
          <option value="active">Active</option>
          <option value="paused">Paused</option>
        </select>
      </div>

      <div className="overflow-x-auto card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs font-semibold text-muted">
              <th className="px-4 py-3">Affiliate</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3 text-right">Clicks</th>
              <th className="px-4 py-3 text-right">Signups</th>
              <th className="px-4 py-3 text-right">Ordered</th>
              <th className="px-4 py-3 text-right">Delivered ₹</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {!rows && !error && <tr><td colSpan={8} className="px-4 py-6 text-muted">Loading…</td></tr>}
            {rows && filtered.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-6 text-muted">{rows.length === 0 ? 'No affiliates yet. Create the first one.' : 'No affiliates match these filters.'}</td></tr>
            )}
            {filtered.map((a) => (
              <tr key={a.id} className="border-b border-border last:border-0 hover:bg-accent/60">
                <td className="px-4 py-3">
                  <Link href={`/affiliates/${a.id}`} className="font-medium text-ink hover:underline">{a.name}</Link>
                  <p className="text-xs text-muted">{a.phoneMasked}{a.area ? ` · ${a.area}` : ''}</p>
                </td>
                <td className="px-4 py-3 text-xs">{KIND_LABEL[a.kind] ?? a.kind}</td>
                <td className="px-4 py-3 font-mono text-xs text-ink">{a.code}</td>
                <td className="px-4 py-3 text-right tabular-nums">{a.stats.clicks}</td>
                <td className="px-4 py-3 text-right tabular-nums">{a.stats.signups}</td>
                <td className="px-4 py-3 text-right tabular-nums">{a.stats.ordered_customers}</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums">{inr(a.stats.delivered_amount)}</td>
                <td className="px-4 py-3 text-xs">
                  {a.status === 'active' ? <span className="font-semibold text-success">Active</span> : <span className="text-muted">Paused</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {creating && (
        <CreateDialog
          created={created}
          onClose={() => { setCreating(false); setCreated(null); }}
          onCreated={(c) => { setCreated(c); load(); }}
        />
      )}
    </div>
  );
}

function CreateDialog({ created, onClose, onCreated }: { created: Created | null; onClose: () => void; onCreated: (c: Created) => void }) {
  const [form, setForm] = useState({ kind: 'rider', name: '', phone: '', area: '', notes: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/affiliates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Could not create the affiliate.');
      onCreated({ ...body, name: form.name });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the affiliate.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={created ? 'Affiliate link ready' : 'New affiliate'} className="card max-h-[92vh] w-full max-w-lg animate-rise overflow-y-auto p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-ink">{created ? 'Link ready' : 'New affiliate'}</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>

        {created ? (
          <div className="flex flex-col gap-5">
            <p className="text-sm text-muted">Share this link or print the QR for <span className="font-semibold text-ink">{created.name}</span>. Visits from the QR are counted separately.</p>
            <CopyLink link={created.link} name={created.name} />
            <AffiliateQr url={created.qrLink} code={created.code} />
            <div className="flex justify-end gap-2">
              <Link href={`/affiliates/${created.id}`} className="btn btn-secondary">Open details</Link>
              <button type="button" className="btn btn-primary" onClick={onClose}>Done</button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-ink">Type</span>
              <select value={form.kind} onChange={set('kind')} className="rounded-xl border border-border px-3 py-2">
                {Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              {form.kind === 'rider' && <span className="text-xs text-muted">Use the rider’s registered number. The link is tied to their rider account.</span>}
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-ink">Name</span>
              <input required minLength={2} maxLength={80} value={form.name} onChange={set('name')} className="rounded-xl border border-border px-3 py-2" placeholder="Full name" />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-ink">Mobile number</span>
              <input required inputMode="numeric" maxLength={14} value={form.phone} onChange={set('phone')} className="rounded-xl border border-border px-3 py-2" placeholder="10-digit number" />
              <span className="text-xs text-muted">One link per number. Customers using this same number are never counted.</span>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-ink">Area <span className="font-normal text-muted">(optional)</span></span>
              <input maxLength={80} value={form.area} onChange={set('area')} className="rounded-xl border border-border px-3 py-2" placeholder="e.g. Manipal, Kadri" />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-ink">Notes <span className="font-normal text-muted">(optional)</span></span>
              <textarea maxLength={500} rows={2} value={form.notes} onChange={set('notes')} className="rounded-xl border border-border px-3 py-2" />
            </label>
            {error && <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Creating…' : 'Create link & QR'}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
