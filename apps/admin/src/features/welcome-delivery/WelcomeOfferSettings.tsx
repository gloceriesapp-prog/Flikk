'use client';
import { useCallback, useEffect, useState } from 'react';
import { validateWelcomeOffer } from '../../../../../packages/welcome-delivery/config.cjs';
import { CustomerLookup } from './CustomerLookup';
import { NumberField } from './NumberField';
import { OfferPreview } from './OfferPreview';
import { OfferReport } from './OfferReport';
import { StepEditor } from './StepEditor';
import { field, send, when, type Draft, type OfferData } from './types';

const problem = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);
// Date boxes show this computer's own time; the saved value is always UTC.
const toLocalInput = (iso: string | null) => (iso ? new Date(Date.parse(iso) - new Date(iso).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : '');
const heading = 'text-base font-semibold text-ink';

export function WelcomeOfferSettings({ onApplyFixedPricing }: { onApplyFixedPricing: () => void }) {
  const [data, setData] = useState<OfferData | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const show = useCallback((body: OfferData) => { setData(body); setDraft({ ...body.config, slots: [...body.config.slots] }); }, []);
  const load = useCallback(async () => {
    try { show(await send<OfferData>('GET')); } catch (error) { setMessage(problem(error, 'Could not load the welcome offer.')); }
  }, [show]);
  useEffect(() => {
    const controller = new AbortController();
    void send<OfferData>('GET', undefined, controller.signal).then(body => { if (!controller.signal.aborted) show(body); })
      .catch(error => { if (!controller.signal.aborted) setMessage(problem(error, 'Could not load the welcome offer.')); });
    return () => controller.abort();
  }, [show]);
  async function save() {
    setBusy(true); setMessage('');
    try {
      await send('PATCH', { config: validateWelcomeOffer(draft), reason });
      await load(); setReason(''); setMessage('Welcome offer saved. Steps customers have already used are unchanged.');
    } catch (error) { setMessage(problem(error, 'Could not save.')); }
    finally { setBusy(false); }
  }
  return <section id="welcome-offer" className="space-y-6 rounded-2xl border border-border bg-white p-5">
    <div><h2 className="text-lg font-semibold text-ink">Welcome offer</h2>
      <p className="mt-1 text-sm text-muted">New customers unlock one reward per order, in this order. The next step unlocks when the previous order is delivered. It applies by itself at checkout, never together with a coupon, and Gloceries pays for it: shop payouts do not change.</p></div>
    {message && <p role="status" className="text-sm text-slate-600">{message}</p>}
    {!draft || !data ? <button type="button" onClick={() => void load()} className="text-sm font-semibold text-blue-600">Reload offer settings</button> : <>
      {!data.activationReady && <p className="rounded-xl bg-slate-50 p-3 text-sm text-muted">The offer cannot be turned on yet: the database and backend updates must be live first.</p>}
      <div className="space-y-2">
        <label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={draft.enabled} disabled={busy || (!data.activationReady && !draft.enabled)} onChange={e => setDraft({ ...draft, enabled: e.target.checked })} />Welcome offer is on</label>
        <label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={draft.deviceRule} disabled={busy} onChange={e => setDraft({ ...draft, deviceRule: e.target.checked })} />One welcome offer per device</label>
      </div>
      <div className="space-y-3"><h3 className={heading}>Steps</h3><StepEditor steps={draft.slots} freeDeliveryFrom={data.freeDeliveryFrom} onChange={slots => setDraft({ ...draft, slots })} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <NumberField label="Whole offer lasts (days after sign-up)" whole value={draft.ladderValidDays} onChange={ladderValidDays => setDraft({ ...draft, ladderValidDays })} />
        <NumberField label="Total budget (₹)" value={draft.budget} placeholder="No limit" onChange={budget => setDraft({ ...draft, budget })} />
        {(['startsAt', 'endsAt'] as const).map(key => <label key={key} className="space-y-1 text-sm text-muted"><span>{key === 'startsAt' ? 'Starts (blank: now)' : 'Ends (blank: never)'}</span>
          <input className={field} type="datetime-local" value={toLocalInput(draft[key])} onChange={e => setDraft({ ...draft, [key]: e.target.value ? new Date(e.target.value).toISOString() : null })} /></label>)}
        <label className="space-y-1 text-sm text-muted"><span>If a delivery fails</span><select className={field} value={draft.failedDeliveryPolicy} onChange={e => setDraft({ ...draft, failedDeliveryPolicy: e.target.value as Draft['failedDeliveryPolicy'] })}><option value="consume">The step counts as used</option><option value="restore">Give the step back</option></select></label>
      </div>
      {draft.budget === null && <p role="status" className="text-sm text-amber-700">Set a budget before turning the offer on. It is the only hard stop if someone finds a way around the device check.</p>}
      <div className="space-y-3"><h3 className={heading}>Preview</h3><OfferPreview steps={draft.slots} /></div>
      <label className="block space-y-1 text-sm text-muted"><span>Reason for this change (saved in the audit log)</span><textarea className={field} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} placeholder="At least 8 characters" /></label>
      <button type="button" disabled={busy || reason.trim().length < 8} onClick={() => void save()} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy ? 'Saving…' : 'Save welcome offer'}</button>
      <p className="text-xs text-muted">Saving never gives back or resets steps customers have used. New amounts and minimum orders apply to everyone at once; new expiry days apply to steps that unlock from now on.</p>
      <div className="space-y-3"><h3 className={heading}>Report</h3><OfferReport report={data.report} /></div>
      <div className="space-y-3"><h3 className={heading}>Find a customer</h3><CustomerLookup onChanged={() => void send<OfferData>('GET').then(body => setData(body)).catch(() => {})} /></div>
      {data.audit.length > 0 && <details><summary className="cursor-pointer text-sm font-semibold">Change history</summary>{data.audit.map(row => <p key={row.id} className="mt-2 text-xs text-muted">{when(row.created_at)} · {row.actor} · {row.action} · {row.reason}</p>)}</details>}
      <details><summary className="cursor-pointer text-sm font-semibold">Checkout fee preset</summary>
        <p className="my-2 text-xs text-muted">Fills the fee form above with ₹27 fixed delivery, ₹6.70 handling for paid delivery, ₹9 handling for free delivery and no extra-shop charge. Review and save that form separately. Rider pay is unchanged.</p>
        <button type="button" onClick={onApplyFixedPricing} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold">Prepare ₹27 delivery · ₹6.70 / ₹9 handling</button></details>
    </>}
  </section>;
}
