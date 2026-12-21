'use client';
import { readWelcomeGifts, welcomeGiftsProblem } from '../../../../../packages/home-content/welcomeGifts.js';

const PREFIX = 'home.welcomeGifts.';
const INPUT = 'mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm text-ink';
export function WelcomeGiftsEditor({ copy, onChange }: { copy: Record<string, string>; onChange: (key: string, value: string) => void }) {
  const config = readWelcomeGifts(copy);
  const issue = welcomeGiftsProblem(copy);
  const field = (key: string, label: string, placeholder: string, numeric = false) => <label className="block text-xs font-medium text-muted">{label}<input className={INPUT} type={numeric ? 'number' : 'text'} min={numeric ? '0.01' : undefined} max={numeric ? '10000' : undefined} step={numeric ? '0.01' : undefined} maxLength={100} value={copy[PREFIX + key] ?? ''} placeholder={placeholder} onChange={event => onChange(PREFIX + key, event.target.value)} /></label>;
  return <section className="card space-y-4 p-5" aria-labelledby="welcome-gifts-heading">
    <div><h2 id="welcome-gifts-heading" className="text-base font-semibold text-ink">First 3 orders · welcome gifts</h2><p className="mt-1 text-xs text-muted">The Home panel replaces the bento grid. Each next gift opens after delivery and lasts 7 days. Save with this page’s Save button.</p></div>
    <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={config.enabled} onChange={event => onChange(PREFIX + 'enabled', String(event.target.checked))} />Show welcome gifts on Home</label>
    <div className="grid gap-4 lg:grid-cols-3">
      <fieldset className="space-y-3 rounded-2xl border border-border bg-accent/30 p-4"><legend className="px-1 text-sm font-semibold">1 · First order</legend>
        {field('gift1Item', 'Free gift items', 'Curry leaves + coriander')}
        {field('gift1Code', 'Gift code', 'OORU1')}
      </fieldset>
      <fieldset className="space-y-3 rounded-2xl border border-border bg-accent/30 p-4"><legend className="px-1 text-sm font-semibold">2 · Fresh Catch</legend>
        <p className="text-xs text-muted">Fish or chicken only, on the second order. Flat rupee discount, not a percentage.</p>
        {field('gift2Amount', 'Discount (₹)', 'Not set — gift stays locked', true)}
        {field('gift2Minimum', 'Minimum eligible spend (₹)', 'Not set', true)}
        {field('gift2Code', 'Gift code', 'Optional display code')}
      </fieldset>
      <fieldset className="space-y-3 rounded-2xl border border-border bg-accent/30 p-4"><legend className="px-1 text-sm font-semibold">3 · Mystery gift</legend>
        {field('gift3Item', 'Gift item', '1 fresh coconut')}
        {field('gift3Code', 'Gift code', 'Optional display code')}
        <p className="text-xs text-muted">Hidden until the third-order milestone. You can replace coconut with 6 eggs or 1 kg onions.</p>
      </fieldset>
    </div>
    {issue && <p role="alert" className="text-sm text-red-700">{issue}</p>}
    <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-950">These settings publish the panel’s gift details. They do not create coupons or add free stock. Configure reward fulfilment and server-side order/category restrictions before accepting redemption. The current coupon engine supports cart discounts, so Fresh Catch-only redemption needs its own checkout integration.</p>
  </section>;
}
