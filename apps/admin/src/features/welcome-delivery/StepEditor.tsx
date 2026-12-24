import { ArrowDown, ArrowUp, Plus, Trash2 } from '@/components/icons';
import { NumberField } from './NumberField';
import { field, rupees, type DraftStep } from './types';

const MAX_STEPS = 6;
const iconButton = 'rounded-lg border border-border p-2 text-ink disabled:opacity-30';

export function StepEditor({ steps, freeDeliveryFrom, onChange }: { steps: DraftStep[]; freeDeliveryFrom: number | null; onChange: (steps: DraftStep[]) => void }) {
  // Steps are always numbered 1, 2, 3… in the order shown.
  const commit = (next: DraftStep[]) => onChange(next.map((step, index) => ({ ...step, step: index + 1 })));
  const edit = (index: number, change: Partial<DraftStep>) => commit(steps.map((step, i) => (i === index ? { ...step, ...change } : step)));
  const move = (index: number, by: -1 | 1) => {
    const next = [...steps];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    commit(next);
  };
  return <div className="space-y-3">
    {steps.map((step, index) => {
      const alreadyFree = step.type === 'free_delivery' && freeDeliveryFrom !== null && step.minCart !== null && step.minCart >= freeDeliveryFrom;
      return <fieldset key={index} className="space-y-3 rounded-xl border border-border p-4">
        <legend className="sr-only">Step {step.step}</legend>
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-ink">Step {step.step}</p>
          <div className="flex gap-2">
            <button type="button" className={iconButton} aria-label={`Move step ${step.step} up`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={16} /></button>
            <button type="button" className={iconButton} aria-label={`Move step ${step.step} down`} disabled={index === steps.length - 1} onClick={() => move(index, 1)}><ArrowDown size={16} /></button>
            <button type="button" className={iconButton} aria-label={`Remove step ${step.step}`} disabled={steps.length === 1} onClick={() => commit(steps.filter((_, i) => i !== index))}><Trash2 size={16} /></button>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 text-sm text-muted"><span>Reward</span>
            <select className={field} value={step.type} onChange={e => edit(index, { type: e.target.value as DraftStep['type'], amount: null, giftItem: null })}>
              <option value="flat_off">Money off</option><option value="free_delivery">Free delivery</option><option value="gift">Free gift</option>
            </select>
          </label>
          {step.type === 'flat_off' && <NumberField label="Amount off (₹)" value={step.amount} onChange={amount => edit(index, { amount })} />}
          {step.type === 'gift' && <>
            <label className="space-y-1 text-sm text-muted"><span>Gift item</span><input className={field} maxLength={60} value={step.giftItem ?? ''} placeholder="Cloth bag" onChange={e => edit(index, { giftItem: e.target.value })} /></label>
            <NumberField label="Cost to us (₹, optional)" value={step.amount} placeholder="Counts towards the budget" onChange={amount => edit(index, { amount })} />
          </>}
          <NumberField label="Minimum order (₹)" value={step.minCart} onChange={minCart => edit(index, { minCart })} />
          <NumberField label="Valid for (days after it unlocks)" whole value={step.validDays} onChange={validDays => edit(index, { validDays })} />
        </div>
        {alreadyFree && <p role="status" className="text-sm text-amber-700">Orders from {rupees(freeDeliveryFrom)} already get free delivery, so this step gives customers nothing extra. Raise that threshold in Checkout fees or change this step.</p>}
        {step.type === 'gift' && step.amount === null && <p className="text-xs text-muted">Without a cost, this gift does not count towards the budget, and any coupon will be used before it.</p>}
      </fieldset>;
    })}
    <button type="button" disabled={steps.length >= MAX_STEPS} onClick={() => commit([...steps, { step: 0, type: 'flat_off', amount: null, giftItem: null, minCart: null, validDays: 14 }])}
      className="flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-semibold disabled:opacity-40"><Plus size={16} />Add step</button>
  </div>;
}
