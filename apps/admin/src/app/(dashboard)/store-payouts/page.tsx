'use client';

// Store payouts — daily, from the store ledger (backend migration
// 20261205100000_store_money_ledger.sql). A store's delivered orders become
// payable when it closes; its payout is due 90 minutes later (Money
// settings). The founder sends the money by GPay / UPI / bank transfer, then
// records it here with the UTR and the payment screenshot; the store sees
// both in its partner app. Every number comes from the server in paise.

import { MoneyStrip } from '@/components/payouts/MoneyStrip';
import { useCallback, useEffect, useState } from 'react';
import clsx from 'clsx';
import { Download, ExternalLink, Plus, X } from '@/components/icons';
import { toast } from '@/components/ui/Toast';
import { formatPaise } from '@/lib/storeLedger';
import { RevealAccountNumber } from '@/components/payouts/RevealAccountNumber';

interface StoreRow {
  storeId: string; storeName: string; closeTime: string | null;
  earnedPaise: number; pendingPaise: number; payablePaise: number; paidPaise: number; balancePaise: number;
  nextPayableAt: string | null; dueBy: string | null; lastPaidAt: string | null; overdue: boolean;
  payee: { method: 'upi' | 'bank' | null; upiId: string | null; accountLast4: string | null; ifsc: string | null; holderName: string | null; verified: boolean };
}
interface Ledger {
  store: { id: string; name: string; close_time: string | null };
  summary: { payablePaise: number; pendingPaise: number; balancePaise: number; paidPaise: number; dueBy: string | null };
  entries: { id: string; type: string; amountPaise: number; payableAt: string; createdAt: string; createdBy: string; reference: string | null; notes: string | null; orderNumber: string | null }[];
  payouts: { id: string; amountPaise: number; mode: string; utr: string; paidAt: string; note: string | null; recordedBy: string }[];
}
interface MoneySettings { gst_on_commission_bps: number; tcs_bps: number; tds_bps: number; payout_due_minutes_after_close: number; effective_from: string; created_by: string; reason: string }

const inputClass = 'w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10';
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '—');
const MODE_LABEL: Record<string, string> = { upi: 'UPI (GPay, PhonePe…)', neft: 'NEFT', imps: 'IMPS', bank_transfer: 'Bank transfer' };
const TYPE_LABEL: Record<string, string> = {
  ORDER_EARNING: 'Order earning', REFUND_REVERSAL: 'Refund taken back', CANCELLATION_REVERSAL: 'Cancellation taken back', ADJUSTMENT: 'Adjustment', PAYOUT: 'Payout',
};
const rupeeString = (paise: number) => (paise / 100).toFixed(2);
const localNow = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

async function openProof(storeId: string, payoutId: string) {
  const res = await fetch(`/api/store-payouts/${storeId}/payouts/${payoutId}/proof`);
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.url) { toast.error(body?.error ?? 'Could not open the screenshot.'); return; }
  window.open(body.url, '_blank', 'noopener,noreferrer');
}

function RecordPayout({ store, onClose, onDone }: { store: StoreRow; onClose: () => void; onDone: () => void }) {
  const [key] = useState(() => crypto.randomUUID());
  const [amount, setAmount] = useState(rupeeString(store.payablePaise));
  const [mode, setMode] = useState('upi');
  const [utr, setUtr] = useState('');
  const [paidAt, setPaidAt] = useState(localNow);
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    Promise.resolve().then(() => setPreview(url));
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function submit() {
    if (!file) { setError('Attach the payment screenshot.'); return; }
    setSaving(true); setError(null);
    const form = new FormData();
    form.set('amount', amount.trim()); form.set('mode', mode); form.set('utr', utr.trim());
    form.set('paidAt', new Date(paidAt).toISOString()); form.set('note', note); form.set('idempotencyKey', key); form.set('screenshot', file);
    try {
      const res = await fetch(`/api/store-payouts/${store.storeId}/payouts`, { method: 'POST', body: form });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? 'Could not record the payout.');
      toast.success(`Payout of ${formatPaise(Number(body.amount_paise))} recorded for ${store.storeName}.`);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record the payout.');
    } finally { setSaving(false); }
  }

  const p = store.payee;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true" aria-label={`Record payout for ${store.storeName}`}>
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold text-ink">Record payout · {store.storeName}</h2>
            <p className="text-sm text-muted">Payable now {formatPaise(store.payablePaise)}. Send the money first, then record it here.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 hover:bg-accent"><X size={18} /></button>
        </div>
        <div className="mb-4 rounded-2xl bg-canvas p-3 text-sm">
          <p className="font-medium text-ink">Pay to</p>
          {p.method === 'upi' ? <p className="text-ink">UPI {p.upiId ?? '—'}</p>
            : p.method === 'bank' ? <p className="text-ink">Account <RevealAccountNumber kind="store" payeeId={store.storeId} masked={p.accountLast4 ? `XXXX${p.accountLast4}` : null} /> · IFSC {p.ifsc ?? '—'}</p>
              : <p className="text-danger">This store has no payout details yet.</p>}
          {p.holderName && <p className="text-muted">{p.holderName}</p>}
          <p className={clsx('text-xs', p.verified ? 'text-success' : 'text-warning')}>{p.verified ? 'Details verified' : 'Details not verified: check the name your UPI app shows before paying'}</p>
        </div>
        <div className="flex flex-col gap-3">
          <label className="text-xs font-medium text-muted">Amount sent (₹)
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputClass} />
          </label>
          <label className="text-xs font-medium text-muted">Sent by
            <select value={mode} onChange={(e) => setMode(e.target.value)} className={inputClass}>
              {Object.entries(MODE_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="text-xs font-medium text-muted">UTR / UPI transaction id
            <input value={utr} onChange={(e) => setUtr(e.target.value)} placeholder="e.g. 433512345678" autoComplete="off" className={clsx(inputClass, 'font-mono')} />
          </label>
          <label className="text-xs font-medium text-muted">Sent at
            <input type="datetime-local" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} className={inputClass} />
          </label>
          <label className="text-xs font-medium text-muted">Payment screenshot (required, JPEG/PNG/WebP up to 5 MB)
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className={inputClass} />
          </label>
          {preview && file && (
            // eslint-disable-next-line @next/next/no-img-element -- local blob preview, not an optimisable remote image
            <img src={preview} alt="Payment screenshot preview" className="max-h-64 rounded-2xl border border-border object-contain" />
          )}
          <label className="text-xs font-medium text-muted">Note for the store (optional)
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className={inputClass} />
          </label>
          {error && <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}
          <button type="button" disabled={saving} onClick={() => void submit()} className="rounded-[10px] bg-brand px-5 py-2.5 text-sm font-medium text-white disabled:opacity-40 hover:bg-brand-strong">
            {saving ? 'Recording…' : 'Record payout'}
          </button>
        </div>
      </div>
    </div>
  );
}

function LedgerPanel({ storeId, onClose, onChanged }: { storeId: string; onClose: () => void; onChanged: () => void }) {
  const [ledger, setLedger] = useState<Ledger | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adjKey, setAdjKey] = useState(() => crypto.randomUUID());
  const [adjAmount, setAdjAmount] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/store-payouts/${storeId}`);
    const body = await res.json().catch(() => null);
    if (!res.ok) { setError(body?.error ?? 'Could not load the ledger.'); return; }
    setLedger(body);
  }, [storeId]);
  useEffect(() => { Promise.resolve().then(load); }, [load]);

  async function adjust() {
    setSaving(true);
    try {
      const res = await fetch(`/api/store-payouts/${storeId}/adjustments`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: adjAmount.trim(), reason: adjReason, idempotencyKey: adjKey }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? 'Could not save the adjustment.');
      toast.success('Adjustment saved.');
      setAdjAmount(''); setAdjReason(''); setAdjKey(crypto.randomUUID());
      await load(); onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the adjustment.');
    } finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/30" role="dialog" aria-modal="true" aria-label="Store ledger">
      <div className="h-full w-full max-w-2xl overflow-y-auto bg-white p-6">
        <div className="mb-4 flex items-start justify-between">
          <h2 className="text-lg font-semibold text-ink">{ledger?.store.name ?? 'Store'} · ledger</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 hover:bg-accent"><X size={18} /></button>
        </div>
        {error && <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}
        {!ledger ? (!error && <p className="text-sm text-muted">Loading…</p>) : (
          <div className="flex flex-col gap-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[['Payable now', ledger.summary.payablePaise], ['Pending (before close)', ledger.summary.pendingPaise], ['Paid so far', ledger.summary.paidPaise], ['Balance', ledger.summary.balancePaise]].map(([label, value]) => (
                <div key={label as string} className="rounded-2xl bg-canvas p-3">
                  <p className="text-xs text-muted">{label}</p>
                  <p className={clsx('text-base font-semibold', Number(value) < 0 ? 'text-danger' : 'text-ink')}>{formatPaise(Number(value))}</p>
                </div>
              ))}
            </div>
            <section>
              <h3 className="mb-2 text-sm font-semibold text-ink">Payouts</h3>
              {ledger.payouts.length === 0 ? <p className="text-sm text-muted">No payouts recorded yet.</p> : (
                <ul className="flex flex-col gap-2">
                  {ledger.payouts.map((p) => (
                    <li key={p.id} className="flex items-center justify-between rounded-2xl bg-canvas px-3 py-2 text-sm">
                      <span>{formatPaise(p.amountPaise)} · {MODE_LABEL[p.mode] ?? p.mode} · <span className="font-mono">{p.utr}</span> · {when(p.paidAt)}</span>
                      <button type="button" onClick={() => void openProof(storeId, p.id)} className="inline-flex items-center gap-1 text-brand hover:underline">Screenshot <ExternalLink size={12} /></button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section>
              <h3 className="mb-2 text-sm font-semibold text-ink">Adjust balance</h3>
              <div className="grid grid-cols-[120px_1fr_auto] gap-2">
                <input value={adjAmount} onChange={(e) => setAdjAmount(e.target.value)} placeholder="₹ (− to take back)" inputMode="decimal" className={inputClass} aria-label="Adjustment amount" />
                <input value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="Reason, e.g. 1 item refunded on order GLO-…" className={inputClass} aria-label="Adjustment reason" />
                <button type="button" disabled={saving} onClick={() => void adjust()} className="rounded-[10px] border border-border px-4 text-sm font-medium text-ink disabled:opacity-40 hover:bg-accent">Save</button>
              </div>
            </section>
            <section>
              <h3 className="mb-2 text-sm font-semibold text-ink">Entries (latest 200)</h3>
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-muted"><th className="py-1.5">When</th><th>What</th><th>Payable from</th><th className="text-right">Amount</th></tr></thead>
                <tbody>
                  {ledger.entries.map((e) => (
                    <tr key={e.id} className="border-t border-border/60">
                      <td className="py-1.5">{when(e.createdAt)}</td>
                      <td>{TYPE_LABEL[e.type] ?? e.type}{e.orderNumber ? ` · ${e.orderNumber}` : ''}{e.notes ? <span className="block text-xs text-muted">{e.notes}</span> : null}</td>
                      <td>{when(e.payableAt)}</td>
                      <td className={clsx('text-right font-medium', e.amountPaise < 0 ? 'text-danger' : 'text-ink')}>{formatPaise(e.amountPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

function MoneySettingsCard() {
  const [current, setCurrent] = useState<MoneySettings | null>(null);
  const [draft, setDraft] = useState({ gst: '', tcs: '', tds: '', due: '', reason: '' });
  const [open, setOpen] = useState(false);
  const load = useCallback(async () => {
    const res = await fetch('/api/money-settings');
    const body = await res.json().catch(() => null);
    if (res.ok && body?.current) {
      setCurrent(body.current);
      setDraft({ gst: String(body.current.gst_on_commission_bps), tcs: String(body.current.tcs_bps), tds: String(body.current.tds_bps), due: String(body.current.payout_due_minutes_after_close), reason: '' });
    }
  }, []);
  useEffect(() => { Promise.resolve().then(load); }, [load]);
  async function save() {
    const res = await fetch('/api/money-settings', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gstOnCommissionBps: Number(draft.gst), tcsBps: Number(draft.tcs), tdsBps: Number(draft.tds), payoutDueMinutesAfterClose: Number(draft.due), reason: draft.reason }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) { toast.error(body?.error ?? 'Could not save money settings.'); return; }
    toast.success('Money settings saved. They apply to orders delivered from now on.');
    await load();
  }
  const pct = (bps: number) => `${bps / 100}%`;
  return (
    <div className="card p-5">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-left">
        <span className="text-sm font-semibold text-ink">Money settings</span>
        <span className="text-xs text-muted">{current ? `GST on commission ${pct(current.gst_on_commission_bps)} · TCS ${pct(current.tcs_bps)} · TDS ${pct(current.tds_bps)} · payout due ${current.payout_due_minutes_after_close} min after close` : 'Loading…'}</span>
      </button>
      {open && current && (
        <div className="mt-4 flex flex-col gap-3">
          <p className="text-xs text-muted">Rates in basis points (100 = 1%). Keep tax rates at 0 until your CA confirms them: a deduction the platform does not remit is wrong. A change applies to orders delivered after you save; delivered orders keep their rates.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {([['gst', 'GST on commission (bps)'], ['tcs', 'TCS (bps)'], ['tds', 'TDS 194-O (bps)'], ['due', 'Payout due after close (min)']] as const).map(([k, label]) => (
              <label key={k} className="text-xs font-medium text-muted">{label}
                <input type="number" min={0} step={1} value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} className={inputClass} />
              </label>
            ))}
          </div>
          <label className="text-xs font-medium text-muted">Why (e.g. &quot;CA confirmed TCS 0.5% on 10 Dec&quot;)
            <input value={draft.reason} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} className={inputClass} />
          </label>
          <button type="button" onClick={() => void save()} className="self-start rounded-[10px] bg-brand px-5 py-2 text-sm font-medium text-white hover:bg-brand-strong">Save settings</button>
          <p className="text-xs text-muted">Last change: {when(current.effective_from)} by {current.created_by} — {current.reason}</p>
        </div>
      )}
    </div>
  );
}

export default function StorePayoutsPage() {
  const [rows, setRows] = useState<StoreRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState<StoreRow | null>(null);
  const [ledgerFor, setLedgerFor] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const [from, setFrom] = useState(`${today.slice(0, 8)}01`);
  const [to, setTo] = useState(today);

  const load = useCallback(async () => {
    const res = await fetch('/api/store-payouts');
    const body = await res.json().catch(() => null);
    if (!res.ok) { setError(body?.error ?? 'Could not load store payouts.'); return; }
    setError(null); setRows(body);
  }, []);
  useEffect(() => {
    Promise.resolve().then(load);
    const timer = setInterval(() => void load(), 60_000);
    return () => clearInterval(timer);
  }, [load]);

  const due = (rows ?? []).filter((r) => r.payablePaise > 0);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Store payouts</h1>
          <p className="text-sm text-muted">Each store is paid daily, within 90 minutes after it closes. Send the money, then record it with the UTR and screenshot.</p>
        </div>
        <div className="flex items-end gap-2">
          <label className="text-xs font-medium text-muted">From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={inputClass} /></label>
          <label className="text-xs font-medium text-muted">To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={inputClass} /></label>
          <a href={`/api/store-payouts/export?from=${from}&to=${to}`} className="inline-flex items-center gap-1.5 rounded-[10px] border border-border px-4 py-2.5 text-sm font-medium text-ink hover:bg-accent"><Download size={14} /> CSV for CA</a>
        </div>
      </div>
      {error && <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}
      <MoneyStrip payee="stores" />
      <MoneySettingsCard />
      {!rows ? (!error && <p className="text-sm text-muted">Loading…</p>) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-sm [&_td+td]:pl-4 [&_th+th]:pl-4">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="px-4 py-3">Store</th><th>Pay to</th><th className="text-right">Payable now</th><th className="text-right">Pending</th>
                <th>Due by</th><th>Last paid</th><th className="px-4" />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-muted">No store money yet. Earnings appear when orders are delivered.</td></tr>}
              {rows.map((r) => (
                <tr key={r.storeId} className={clsx('border-t border-border/60', r.overdue && 'bg-danger/5')}>
                  <td className="px-4 py-3 font-medium text-ink">{r.storeName}{r.balancePaise < 0 && <span className="block text-xs text-danger">Owes {formatPaise(-r.balancePaise)} (taken from next payout)</span>}</td>
                  <td className="text-xs">{r.payee.method === 'upi' ? r.payee.upiId : r.payee.method === 'bank' ? `••${r.payee.accountLast4} ${r.payee.ifsc ?? ''}` : <span className="text-danger">No details</span>}</td>
                  <td className="text-right font-semibold text-ink">{formatPaise(r.payablePaise)}</td>
                  <td className="text-right text-muted">{formatPaise(r.pendingPaise)}</td>
                  <td className={clsx(r.overdue ? 'font-semibold text-danger' : 'text-ink')}>{r.payablePaise > 0 ? `${when(r.dueBy)}${r.overdue ? ' · overdue' : ''}` : '—'}</td>
                  <td className="text-muted">{when(r.lastPaidAt)}</td>
                  <td className="whitespace-nowrap px-4 text-right">
                    <button type="button" onClick={() => setLedgerFor(r.storeId)} className="mr-2 text-sm text-ink hover:underline">Ledger</button>
                    <button type="button" disabled={r.payablePaise <= 0} onClick={() => setPaying(r)} className="inline-flex items-center gap-1 rounded-[10px] bg-brand px-3 py-1.5 text-sm font-medium text-white disabled:opacity-30 hover:bg-brand-strong"><Plus size={13} /> Record payout</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {due.length > 0 && <p className="border-t border-border/60 px-4 py-3 text-xs text-muted">{due.length} store{due.length === 1 ? '' : 's'} to pay · {formatPaise(due.reduce((t, r) => t + r.payablePaise, 0))} in all</p>}
        </div>
      )}
      {paying && <RecordPayout store={paying} onClose={() => setPaying(null)} onDone={() => { setPaying(null); void load(); }} />}
      {ledgerFor && <LedgerPanel storeId={ledgerFor} onClose={() => setLedgerFor(null)} onChanged={() => void load()} />}
    </div>
  );
}
