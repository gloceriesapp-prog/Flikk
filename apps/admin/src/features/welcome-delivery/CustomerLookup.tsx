import { useState } from 'react';
import { welcomeRewardTitle, type WelcomeRewardType } from '../../../../../packages/welcome-delivery/config.cjs';
import { field, rupees, send, when } from './types';

interface Lookup {
  customer: { id: string; name: string | null; phoneMasked: string; joinedAt: string };
  ladder: { expires_at: string; history_used: number; outcome: string | null; device_blocked_at: string | null; device_override_at: string | null } | null;
  steps: { step: number; unlocked_at: string; expires_at: string; reserved_redemption: string | null; consumed_at: string | null; expired_at: string | null; from_history: boolean }[];
  devices: { device: string; kind: string; firstSeenAt: string; lastSeenAt: string; phones: number }[];
  history: { id: string; step: number | null; reward_type: WelcomeRewardType | null; gift_item: string | null; waived: number; state: string; unverified_device: boolean; created_at: string }[];
}
const OUTCOME: Record<string, string> = { completed: 'Finished every step', expired: 'Expired', not_eligible: 'Not eligible (existing customer)' };
const stepState = (step: Lookup['steps'][number]) => (step.from_history ? 'Counted from an earlier order' : step.consumed_at ? `Used ${when(step.consumed_at)}`
  : step.expired_at ? `Expired ${when(step.expired_at)}` : step.reserved_redemption ? 'On an order now' : `Open until ${when(step.expires_at)}`);
const reward = (row: Lookup['history'][number]) => (row.reward_type
  ? welcomeRewardTitle({ type: row.reward_type, amount: Number(row.waived), giftItem: row.gift_item }) : 'Free delivery (old offer)');

export function CustomerLookup({ onChanged }: { onChanged: () => void }) {
  const [phone, setPhone] = useState('');
  const [found, setFound] = useState<Lookup | null>(null);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(work: () => Promise<void>) {
    setBusy(true); setMessage('');
    try { await work(); } catch (error) { setMessage(error instanceof Error ? error.message : 'Something went wrong. Try again.'); }
    finally { setBusy(false); }
  }
  const find = () => run(async () => { setFound(null); setFound(await send<Lookup>('POST', { action: 'lookup', phone })); });
  const act = (action: 'restore' | 'allow_device', id: string, done: string) => run(async () => {
    await send('POST', { action, id, reason });
    setFound(await send<Lookup>('POST', { action: 'lookup', phone }));
    setReason(''); setMessage(done); onChanged();
  });
  const canAct = !busy && reason.trim().length >= 8;
  const ladder = found?.ladder;
  const blocked = !!ladder?.device_blocked_at && !ladder.device_override_at && !ladder.outcome;
  return <div className="space-y-3">
    <form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); void find(); }}>
      <label className="space-y-1 text-sm text-muted"><span>Customer’s mobile number</span><input className={field} type="tel" inputMode="numeric" autoComplete="off" value={phone} onChange={e => setPhone(e.target.value)} placeholder="10 digits" /></label>
      <button type="submit" disabled={busy || !phone.trim()} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold disabled:opacity-40">Find customer</button>
    </form>
    {message && <p role="status" className="text-sm text-slate-600">{message}</p>}
    {found && <div className="space-y-4 rounded-xl border border-border p-4 text-sm">
      <p className="text-ink"><strong>{found.customer.name || 'No name'}</strong> · {found.customer.phoneMasked} · joined {when(found.customer.joinedAt)}</p>
      {ladder ? <p className="text-muted">{ladder.outcome ? OUTCOME[ladder.outcome] ?? ladder.outcome : `Offer open until ${when(ladder.expires_at)}`}
        {ladder.history_used > 0 && ` · ${ladder.history_used} earlier delivered orders counted`}
        {ladder.device_override_at && ` · Device allowed ${when(ladder.device_override_at)}`}</p> : <p className="text-muted">This customer has not started the offer yet.</p>}
      {found.steps.length > 0 && <ul className="space-y-1">{found.steps.map(step => <li key={step.step}><strong>Step {step.step}</strong>: {stepState(step)}</li>)}</ul>}
      <label className="block space-y-1 text-muted"><span>Reason for a change (saved in the audit log)</span><input className={field} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} placeholder="At least 8 characters" /></label>
      {blocked && <div className="flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 p-3"><p className="flex-1 text-amber-800">Blocked: a welcome offer was already used on this customer’s device.</p>
        <button type="button" disabled={!canAct} onClick={() => void act('allow_device', found.customer.id, 'This customer can now use the welcome offer.')} className="rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-40">Allow this customer</button></div>}
      <div><p className="font-semibold text-ink">Rewards</p>{found.history.length ? <ul>{found.history.map(row => <li key={row.id} className="flex flex-wrap items-center gap-3 border-t border-border py-2">
        <span className="flex-1">{row.step ? `Step ${row.step}: ` : ''}{reward(row)} · {row.state} · cost {rupees(row.waived)} · {when(row.created_at)}{row.unverified_device ? ' · no device check' : ''}</span>
        {row.state === 'consumed' && row.step !== null && <button type="button" disabled={!canAct} className="font-semibold text-blue-600 disabled:opacity-40" onClick={() => void act('restore', row.id, 'The step was given back.')}>Give this step back</button>}
      </li>)}</ul> : <p className="text-muted">None yet.</p>}</div>
      <div><p className="font-semibold text-ink">Devices</p>{found.devices.length ? <ul className="text-muted">{found.devices.map(row => <li key={`${row.kind}:${row.device}`}><span className="font-mono text-xs">{row.device}</span> · last seen {when(row.lastSeenAt)} · {row.phones} phone {row.phones === 1 ? 'number' : 'numbers'}</li>)}</ul> : <p className="text-muted">None recorded.</p>}</div>
    </div>}
  </div>;
}
