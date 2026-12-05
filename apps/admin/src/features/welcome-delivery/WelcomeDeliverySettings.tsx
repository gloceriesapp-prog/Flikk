'use client';
import { useCallback, useEffect, useState } from 'react';
import { validateWelcomeOffer, type WelcomeOfferConfig } from '../../../../../packages/welcome-delivery/config.cjs';
import { RedemptionHistory, type Redemption, type HistoryCursor } from './RedemptionHistory';
interface Data { config: WelcomeOfferConfig; activationReady: boolean; metrics: Record<string, number>; history: Redemption[]; nextCursor: HistoryCursor | null; audit: { id: number; actor: string; action: string; reason: string; created_at: string }[] }
const field = 'w-full rounded-xl border border-border bg-white px-3 py-2 text-sm text-ink';
async function fetchSettings(signal?: AbortSignal): Promise<Data> {
  const response = await fetch('/api/welcome-delivery', { cache: 'no-store', signal });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error);
  return body;
}

export function WelcomeDeliverySettings({ onApplyFixedPricing }: { onApplyFixedPricing: () => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [draft, setDraft] = useState<WelcomeOfferConfig | null>(null);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const body = await fetchSettings();
      setData(body); setDraft(body.config);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not load the welcome offer.'); }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    void fetchSettings(controller.signal).then(body => { if (!controller.signal.aborted) { setData(body); setDraft(body.config); } })
      .catch(error => { if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : 'Could not load the welcome offer.'); });
    return () => controller.abort();
  }, []);
  async function save() {
    if (!draft) return;
    setBusy(true); setMessage('');
    try {
      const config = validateWelcomeOffer(draft);
      const response = await fetch('/api/welcome-delivery', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ config, reason }) });
      const body = await response.json(); if (!response.ok) throw new Error(body.error);
      await load(); setReason(''); setMessage('Welcome offer saved. Existing orders and used rewards are unchanged.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save.'); }
    finally { setBusy(false); }
  }
  async function correct(row: Redemption) {
    if (reason.trim().length < 8) { setMessage('Enter a correction reason below before restoring a consumed reward.'); return; }
    setBusy(true);
    try {
      const response = await fetch('/api/welcome-delivery', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: row.id, reason }) });
      const body = await response.json(); if (!response.ok) throw new Error(body.error);
      await load(); setReason(''); setMessage('Correction recorded with your reason.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not correct.'); }
    finally { setBusy(false); }
  }
  return <section id="welcome-delivery" className="space-y-4 rounded-2xl border border-border bg-white p-5">
    <div><h2 className="text-lg font-semibold text-ink">Welcome free deliveries</h2>
      <p className="mt-1 text-sm text-muted">Each OTP-verified phone number gets up to three delivery-fee waivers. Handling is charged on every order. After the allowance, normal delivery and handling fees apply.</p></div>
    {message && <p role="status" className="text-sm text-slate-600">{message}</p>}
    {!draft || !data ? <button type="button" onClick={() => void load()} className="text-sm font-semibold text-blue-600">Reload offer settings</button> : <>
      {!data.activationReady && <p className="rounded-xl bg-slate-50 p-3 text-sm text-muted">Activation is locked until the delivery-only database update and backend rollout are ready. Google Device Recall is not required for this version.</p>}
      <label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={draft.enabled} disabled={busy || !data.activationReady} onChange={e => setDraft({ ...draft, enabled: e.target.checked })} />Enable welcome delivery offer</label>
      <div className="grid gap-4 sm:grid-cols-2">
        {([['limit','Free deliveries per phone',1,3],['minCartValue','Minimum eligible item total (₹)',0,1000000],['maxDistanceKm','Maximum delivery distance (km)',0.1,100],['validityDays','Validity from first eligibility check (days)',1,3650],['budget','Total delivery subsidy budget (₹)',0,100000000]] as const).map(([key,label,min,max]) => <label key={key} className="space-y-1 text-sm text-muted"><span>{label}</span><input aria-label={label} className={field} type="number" min={min} max={max} step={key==='limit'||key==='validityDays' ? 1 : 0.01} value={draft[key] ?? ''} placeholder={key==='budget' || key==='validityDays' ? 'No limit' : undefined} onChange={e => setDraft({ ...draft, [key]: e.target.value==='' && (key==='budget'||key==='validityDays') ? null : Number(e.target.value) })} /></label>)}
        {(['startsAt','endsAt'] as const).map(key => <label key={key} className="space-y-1 text-sm text-muted"><span>{key==='startsAt' ? 'Starts at (UTC ISO date)' : 'Ends at (UTC ISO date)'}</span><input className={field} aria-label={key} placeholder="2026-12-10T00:00:00Z or blank" value={draft[key] ?? ''} onChange={e => setDraft({ ...draft, [key]: e.target.value || null })} /></label>)}
        <label className="space-y-1 text-sm text-muted"><span>Failed delivery policy</span><select className={field} value={draft.failedDeliveryPolicy} onChange={e => setDraft({ ...draft, failedDeliveryPolicy: e.target.value as 'consume'|'restore' })}><option value="consume">Consume benefit</option><option value="restore">Restore if nothing was delivered</option></select></label>
      </div>
      <p className="text-xs text-muted">Change the allowance here (1–3) and both handling prices in Checkout fees: one for free delivery and one for paid delivery. Completed historical orders count toward the allowance. Cancellations release reserved rewards. Re-enabling the offer never resets usage.</p>
      <button type="button" onClick={onApplyFixedPricing} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold">Prepare ₹27 delivery · ₹6.70 / ₹9 handling</button>
      <p className="text-xs text-muted">This fills the fee form with ₹27 fixed delivery, ₹6.70 handling for paid delivery, ₹9 handling for free delivery and ₹0 extra-shop surcharge. Review and save that fee form separately. Rider pay is unchanged.</p>
      <label className="block space-y-1 text-sm text-muted"><span>Change or correction reason</span><textarea className={field} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} placeholder="Explain this change (at least 8 characters)" /></label>
      <button type="button" disabled={busy || reason.trim().length<8} onClick={() => void save()} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy ? 'Saving…' : 'Save welcome offer'}</button>
      <div className="flex flex-wrap gap-4 text-sm text-ink">{Object.entries(data.metrics).map(([key,value]) => <span key={key}>{key}: <strong>{value}</strong></span>)}</div>
      <RedemptionHistory key={JSON.stringify(data.history)} initialRows={data.history} initialCursor={data.nextCursor} busy={busy} onCorrect={row => void correct(row)} />
      {data.audit.length>0 && <details><summary className="cursor-pointer text-sm font-semibold">Configuration and correction history</summary>{data.audit.map(row => <p key={row.id} className="mt-2 text-xs text-muted">{row.created_at} · {row.action} · {row.reason}</p>)}</details>}
    </>}
  </section>;
}
