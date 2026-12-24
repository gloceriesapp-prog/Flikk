import { useState } from 'react';
import { welcomeRewardTitle } from '../../../../../packages/welcome-delivery/config.cjs';
import { field, rupees, type DraftStep } from './types';

const LOOK = { done: 'bg-[#E8F3E9] text-[#4A4F4A]', current: 'bg-[#D7F6DC] text-[#1F6B30]', locked: 'bg-[#E3E5E1] text-[#4A4F4A]' };

// The Home card in the customer app, drawn from the unsaved draft.
export function OfferPreview({ steps }: { steps: DraftStep[] }) {
  const [chosen, setChosen] = useState(0);
  const at = Math.min(chosen, steps.length); // steps.length = finished
  const total = steps.length;
  return <div className="space-y-3">
    <label className="block max-w-xs space-y-1 text-sm text-muted"><span>Show the card for a customer</span>
      <select className={field} value={at} onChange={e => setChosen(Number(e.target.value))}>
        {steps.map((step, index) => <option key={step.step} value={index}>on step {step.step}</option>)}
        <option value={total}>who just finished every step</option>
      </select>
    </label>
    <div className="max-w-sm rounded-2xl bg-[#288237] p-4 text-center text-white">
      <p className="text-[11px] font-semibold">WELCOME TO gloceries</p>
      {at === total ? <p className="py-4 text-lg font-extrabold">All {total} gifts used. Thank you!</p> : <>
        <p className="mt-1 text-base font-extrabold"><span className="text-[#FFD93D]">{total} {total === 1 ? 'GIFT' : 'GIFTS'}</span> {total === 1 ? 'ON YOUR FIRST ORDER' : `ON YOUR FIRST ${total} ORDERS`}</p>
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {steps.map((step, index) => {
            const state = index < at ? 'done' : index === at ? 'current' : 'locked';
            return <div key={step.step} className={`flex min-w-[76px] flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-3 text-[11px] ${LOOK[state]}`}>
              <span className="font-semibold">Step {step.step}</span>
              <span className={state === 'current' ? 'text-sm font-extrabold' : 'font-semibold'}>{welcomeRewardTitle({ ...step, amount: step.amount ?? 0 })}</span>
              <span>{state === 'done' ? 'Used' : state === 'locked' ? `Unlocks after step ${step.step - 1}` : `Min ${rupees(step.minCart)} · Expires in ${step.validDays ?? 0} days`}</span>
            </div>;
          })}
        </div>
      </>}
    </div>
    <p className="text-xs text-muted">{at === total ? 'Shown once. After that the card never comes back.' : 'Shown on Home only while the customer’s offer is active.'}</p>
  </div>;
}
