'use client';

// Affiliates: one link https://www.gloceries.com/r/<CODE> + QR per rider,
// promoter or shop. Same data and rules as admin → Marketing → Affiliates:
// clicks, new customers who signed up with the number they left on the link
// page, and DELIVERED orders only.
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api } from '@/components/types';
import { AffiliateShare, KIND_LABEL, inr } from '@/components/affiliates/AffiliateShare';

interface Stats { clicks: number; unique_visitors: number; leads: number; signups: number; ordered_customers: number; delivered_orders: number; delivered_amount: number }
interface Affiliate { id: string; code: string; kind: string; name: string; phoneMasked: string; area: string | null; status: string; link: string; qrLink: string; stats: Stats }
interface Created { id: string; code: string; link: string; qrLink: string; name: string }

const field = 'h-11 w-full rounded-lg border border-line bg-surface px-3 outline-none focus:border-fg';

export default function AffiliatesPage() {
  const [rows, setRows] = useState<Affiliate[] | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('all');
  const [status, setStatus] = useState('all');
  const [creating, setCreating] = useState(false);
  const [toast, setToast] = useState('');

  const load = useCallback(() => {
    api<{ affiliates: Affiliate[] }>('/api/affiliates')
      .then((d) => { setRows(d.affiliates); setError(''); })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3000); return () => clearTimeout(t); }, [toast]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (rows ?? []).filter((a) => (kind === 'all' || a.kind === kind) && (status === 'all' || a.status === status)
      && (!q || a.name.toLowerCase().includes(q) || a.code.toLowerCase().includes(q) || (a.area ?? '').toLowerCase().includes(q)));
  }, [rows, query, kind, status]);

  const totals = useMemo(() => filtered.reduce((t, a) => ({
    clicks: t.clicks + a.stats.clicks, signups: t.signups + a.stats.signups,
    ordered: t.ordered + a.stats.ordered_customers, paise: t.paise + Math.round(a.stats.delivered_amount * 100),
  }), { clicks: 0, signups: 0, ordered: 0, paise: 0 }), [filtered]);

  return (
    <div className="min-h-dvh pb-28 sm:pb-10">
      <header className="sticky top-0 z-20 border-b border-line bg-black">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3">
          <div className="min-w-0">
            <Link href="/" className="text-xs text-muted">← Catalogue</Link>
            <h1 className="text-lg font-semibold tracking-tight">Affiliates</h1>
          </div>
          <button onClick={() => setCreating(true)} className="hidden h-10 rounded-lg bg-fg px-4 text-sm font-semibold text-black sm:block">New affiliate</button>
        </div>
      </header>

      <main className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4">
        <p className="text-sm text-muted">Unique links and QR codes for riders, promoters and shops. Orders count only when delivered.</p>
        {error && <p role="alert" className="rounded-lg border border-danger/40 px-4 py-3 text-sm text-danger">{error}</p>}

        <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          {[
            ['Link clicks', totals.clicks.toLocaleString('en-IN')],
            ['New customers signed up', totals.signups.toLocaleString('en-IN')],
            ['Customers with a delivered order', totals.ordered.toLocaleString('en-IN')],
            ['Delivered order value', inr(totals.paise / 100)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border border-line bg-surface p-4">
              <p className="text-xs text-muted">{label}</p>
              <p className="tabular mt-1 text-2xl font-semibold">{rows ? value : '—'}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-2 sm:grid-cols-[1fr_180px_180px]">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, code or area" aria-label="Search affiliates" className={field} />
          <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Type" className={field}>
            <option value="all">All types</option>
            {Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status" className={field}>
            <option value="all">Active & paused</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
          </select>
        </div>

        <div className="overflow-hidden rounded-lg border border-line">
          <div className="hidden grid-cols-[2fr_1fr_1fr_repeat(4,minmax(0,1fr))_1fr] gap-3 border-b border-line bg-surface px-4 py-3 text-xs font-medium text-muted md:grid">
            <span>Affiliate</span><span>Type</span><span>Code</span>
            <span className="text-right">Clicks</span><span className="text-right">Signups</span><span className="text-right">Ordered</span><span className="text-right">Delivered</span><span>Status</span>
          </div>
          {!rows && !error && <p className="px-4 py-6 text-sm text-muted">Loading…</p>}
          {rows && filtered.length === 0 && (
            <p className="px-4 py-6 text-sm text-muted">{rows.length === 0 ? 'No affiliates yet. Create the first one.' : 'No affiliates match these filters.'}</p>
          )}
          {filtered.map((a) => (
            <Link key={a.id} href={`/affiliates/${a.id}`}
              className="grid grid-cols-2 gap-x-3 gap-y-1 border-b border-line px-4 py-3 text-sm last:border-0 hover:bg-raised md:grid-cols-[2fr_1fr_1fr_repeat(4,minmax(0,1fr))_1fr] md:items-center">
              <span className="col-span-2 md:col-span-1">
                <span className="font-medium">{a.name}</span>
                <span className="block text-xs text-muted">{a.phoneMasked}{a.area ? ` · ${a.area}` : ''}</span>
              </span>
              <span className="text-xs text-muted md:text-fg">{KIND_LABEL[a.kind] ?? a.kind}</span>
              <span className="text-right font-mono text-xs md:text-left">{a.code}</span>
              <span className="tabular text-xs md:text-right md:text-sm"><span className="text-muted md:hidden">Clicks </span>{a.stats.clicks}</span>
              <span className="tabular text-right text-xs md:text-sm"><span className="text-muted md:hidden">Signups </span>{a.stats.signups}</span>
              <span className="tabular text-xs md:text-right md:text-sm"><span className="text-muted md:hidden">Ordered </span>{a.stats.ordered_customers}</span>
              <span className="tabular text-right font-semibold">{inr(a.stats.delivered_amount)}</span>
              <span className={`text-xs font-medium ${a.status === 'active' ? 'text-emerald-400' : 'text-muted'}`}>{a.status === 'active' ? 'Active' : 'Paused'}</span>
            </Link>
          ))}
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-black px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:hidden">
        <button onClick={() => setCreating(true)} className="h-12 w-full rounded-lg bg-fg font-semibold text-black">New affiliate</button>
      </div>

      {creating && <CreateSheet onClose={() => setCreating(false)} onCreated={load} onToast={setToast} />}
      {toast && <div role="status" className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md rounded-lg border border-line bg-raised px-4 py-3 text-sm sm:bottom-6">{toast}</div>}
    </div>
  );
}

function CreateSheet({ onClose, onCreated, onToast }: { onClose: () => void; onCreated: () => void; onToast: (m: string) => void }) {
  const [form, setForm] = useState({ kind: 'promoter', name: '', phone: '', area: '', notes: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<Created | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const c = await api<Omit<Created, 'name'>>('/api/affiliates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      setCreated({ ...c, name: form.name.trim() });
      onCreated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={created ? 'Affiliate link ready' : 'New affiliate'}
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-line bg-black p-5 pb-[max(20px,env(safe-area-inset-bottom))] sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{created ? 'Link ready' : 'New affiliate'}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="h-9 w-9 rounded-lg border border-line text-muted">✕</button>
        </div>
        {created ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted">Share this link or print the QR for <span className="font-semibold text-fg">{created.name}</span>.</p>
            <AffiliateShare link={created.link} qrLink={created.qrLink} code={created.code} name={created.name} onCopied={onToast} />
            <div className="flex justify-end gap-2">
              <Link href={`/affiliates/${created.id}`} className="flex h-11 items-center rounded-lg border border-line px-4 text-sm">Open details</Link>
              <button type="button" onClick={onClose} className="h-11 rounded-lg bg-fg px-4 text-sm font-semibold text-black">Done</button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Type</span>
              <select value={form.kind} onChange={set('kind')} className={field}>
                {Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              {form.kind === 'rider' && <span className="text-xs text-muted">Use the rider’s registered number. The link is tied to their rider account.</span>}
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Name</span>
              <input required minLength={2} maxLength={80} value={form.name} onChange={set('name')} placeholder="Full name" className={field} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Mobile number</span>
              <input required inputMode="numeric" maxLength={14} value={form.phone} onChange={set('phone')} placeholder="10-digit number" className={field} />
              <span className="text-xs text-muted">One link per number. A customer using this same number is never counted.</span>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Area <span className="font-normal text-muted">(optional)</span></span>
              <input maxLength={80} value={form.area} onChange={set('area')} placeholder="e.g. Kaup, Manipal" className={field} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Notes <span className="font-normal text-muted">(optional)</span></span>
              <textarea maxLength={500} rows={2} value={form.notes} onChange={set('notes')} className="w-full rounded-lg border border-line bg-surface px-3 py-2 outline-none focus:border-fg" />
            </label>
            {error && <p role="alert" className="rounded-lg border border-danger/40 px-3 py-2 text-sm text-danger">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="h-11 rounded-lg border border-line px-4 text-sm">Cancel</button>
              <button type="submit" disabled={saving} className="h-11 rounded-lg bg-fg px-4 text-sm font-semibold text-black disabled:opacity-30">{saving ? 'Creating…' : 'Create link & QR'}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
