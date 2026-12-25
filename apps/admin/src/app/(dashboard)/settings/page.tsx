'use client';

// Founder account + notification preferences (still mock — admin has no
// login flow built yet, same "believable shape from day one" convention
// as every other screen's mock data) + Delivery (real, backed by
// public.delivery_settings via app/api/delivery-settings/route.ts —
// apps/customer's own BillDetailsCard/CheckoutScreen read this exact same
// row, so a change here takes effect for every customer immediately, no
// app release needed) + Commission by category (real, see
// components/settings/CommissionSettingsCard.tsx — the very next checkout
// after a save uses the new rates).

import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { CommissionSettingsCard } from '@/components/settings/CommissionSettingsCard';
import { WelcomeOfferSettings } from '@/features/welcome-delivery/WelcomeOfferSettings';
import { DeliveryWindowsCard } from '@/components/settings/DeliveryWindowsCard';
import { OrderSlaCard } from '@/components/settings/OrderSlaCard';
import { fetchDeliverySettings, minuteToTimeInput, timeInputToMinute, type DeliverySettings } from '@/lib/supabase/deliverySettings';
import { toast } from '@/components/ui/Toast';

type TierDraft = { upToKm: string; fee: string };

function tiersEqual(draft: TierDraft[], saved: DeliverySettings['deliveryFeeTiers']): boolean {
  return draft.length === saved.length && draft.every((tier, i) => Number(tier.upToKm) === saved[i]!.upToKm && Number(tier.fee) === saved[i]!.fee);
}

const NOTIFICATION_PREFS = [
  { key: 'unassignedOrder', label: 'Order unassigned too long', description: 'Alert when a packed order has no rider after 20 minutes.' },
  { key: 'newApplication', label: 'New store or rider application', description: 'Alert the moment someone applies to join.' },
  { key: 'payoutReady', label: 'Weekly payout ready', description: 'Alert when a new settlement cycle is ready to review.' },
] as const;

function ToggleSwitch({ checked, onChange, disabled = false, label }: { checked: boolean; onChange: () => void; disabled?: boolean; label?: string }) {
  return (
    <button
      type="button"
      onClick={onChange}
      disabled={disabled}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={clsx('relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50', checked ? 'bg-brand' : 'bg-border-strong')}
    >
      <span
        className={clsx(
          'absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white transition-transform',
          checked ? 'translate-x-[22px]' : 'translate-x-0.5'
        )}
      />
    </button>
  );
}

// Same rule as rider_delivery_pay (migration 20261204140000): base + per km x
// each full road km, capped when a cap is set. For the examples shown here.
function cappedPay(draft: { riderBasePayout: string; riderPerKmPayout: string; riderMaxPayout: string }, km: number): number {
  const raw = Number(draft.riderBasePayout) + Number(draft.riderPerKmPayout) * Math.floor(km);
  const cap = Number(draft.riderMaxPayout);
  return Math.round((cap > 0 ? Math.min(raw, cap) : raw) * 100) / 100;
}

export default function SettingsPage() {
  const [prefs, setPrefs] = useState<Record<string, boolean>>({
    unassignedOrder: true,
    newApplication: true,
    payoutReady: false,
  });

  // Delivery — the one real (non-mock) section on this page. `draft` is
  // what the two inputs/toggle edit; `saved` is what's actually live,
  // so "Save changes" only enables once draft genuinely differs from it.
  const [saved, setSaved] = useState<DeliverySettings | null>(null);
  const [draft, setDraft] = useState<{
    flatDeliveryFee: string;
    freeDeliveryEnabled: boolean;
    freeDeliveryThreshold: string;
    handlingFee: string;
    freeDeliveryHandlingFee: string;
    originalDeliveryFee: string;
    originalHandlingFee: string;
    deliveryFeeShowFree: boolean;
    handlingFeeShowFree: boolean;
    estimatedDeliveryMinutes: string;
    riderBasePayout: string;
    riderExtraStopPayout: string;
    riderPerKmPayout: string;
    riderMaxPayout: string;
    extraStopFee: string;
    defaultDeliveryRadiusKm: string;
    roadDistanceFactor: string;
    maxStoreSpreadKm: string;
    storeResponseTimeoutMinutes: string;
    bulkResponseTimeoutMinutes: string;
    checkoutHoldMinutes: string;
    checkoutReconciliationGraceMinutes: string;
    deliveryFeeTiers: TierDraft[];
    orderingOpens: string;
    orderingCloses: string;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    fetchDeliverySettings().then((settings) => {
      setSaved(settings);
      setDraft({
        flatDeliveryFee: String(settings.flatDeliveryFee),
        freeDeliveryEnabled: settings.freeDeliveryEnabled,
        freeDeliveryThreshold: String(settings.freeDeliveryThreshold),
        handlingFee: String(settings.handlingFee),
        freeDeliveryHandlingFee: String(settings.freeDeliveryHandlingFee ?? 9),
        originalDeliveryFee: settings.originalDeliveryFee == null ? '' : String(settings.originalDeliveryFee),
        originalHandlingFee: settings.originalHandlingFee == null ? '' : String(settings.originalHandlingFee),
        deliveryFeeShowFree: settings.deliveryFeeShowFree ?? true,
        handlingFeeShowFree: settings.handlingFeeShowFree ?? true,
        estimatedDeliveryMinutes: String(settings.estimatedDeliveryMinutes),
        riderBasePayout: String(settings.riderBasePayout),
        riderExtraStopPayout: String(settings.riderExtraStopPayout),
        riderPerKmPayout: String(settings.riderPerKmPayout),
        riderMaxPayout: String(settings.riderMaxPayout),
        extraStopFee: String(settings.extraStopFee),
        defaultDeliveryRadiusKm: String(settings.defaultDeliveryRadiusKm),
        roadDistanceFactor: String(settings.roadDistanceFactor),
        maxStoreSpreadKm: String(settings.maxStoreSpreadKm),
        checkoutHoldMinutes: String(settings.checkoutHoldMinutes),
        checkoutReconciliationGraceMinutes: String(settings.checkoutReconciliationGraceMinutes),
        storeResponseTimeoutMinutes: String(settings.storeResponseTimeoutMinutes),
        bulkResponseTimeoutMinutes: String(settings.bulkResponseTimeoutMinutes),
        deliveryFeeTiers: settings.deliveryFeeTiers.map((tier) => ({ upToKm: String(tier.upToKm), fee: String(tier.fee) })),
        orderingOpens: minuteToTimeInput(settings.orderingOpensMinute),
        orderingCloses: minuteToTimeInput(settings.orderingClosesMinute),
      });
    }).catch(() => setSaveError('Could not load delivery settings. Refresh to try again.'));

  }, []);

  const isDirty =
    draft !== null &&
    saved !== null &&
    (Number(draft.flatDeliveryFee) !== saved.flatDeliveryFee ||
      draft.freeDeliveryEnabled !== saved.freeDeliveryEnabled ||
      Number(draft.freeDeliveryThreshold) !== saved.freeDeliveryThreshold ||
      Number(draft.handlingFee) !== saved.handlingFee ||
      (saved.freeDeliveryHandlingFee != null && Number(draft.freeDeliveryHandlingFee) !== saved.freeDeliveryHandlingFee) ||
      (draft.originalDeliveryFee === '' ? null : Number(draft.originalDeliveryFee)) !== (saved.originalDeliveryFee ?? null) ||
      (draft.originalHandlingFee === '' ? null : Number(draft.originalHandlingFee)) !== (saved.originalHandlingFee ?? null) ||
      draft.deliveryFeeShowFree !== (saved.deliveryFeeShowFree ?? true) ||
      draft.handlingFeeShowFree !== (saved.handlingFeeShowFree ?? true) ||
      Number(draft.estimatedDeliveryMinutes) !== saved.estimatedDeliveryMinutes ||
      Number(draft.riderBasePayout) !== saved.riderBasePayout ||
      Number(draft.riderExtraStopPayout) !== saved.riderExtraStopPayout ||
      Number(draft.riderPerKmPayout) !== saved.riderPerKmPayout ||
      Number(draft.riderMaxPayout) !== saved.riderMaxPayout ||
      Number(draft.extraStopFee) !== saved.extraStopFee ||
      Number(draft.defaultDeliveryRadiusKm) !== saved.defaultDeliveryRadiusKm ||
      Number(draft.roadDistanceFactor) !== saved.roadDistanceFactor ||
      Number(draft.maxStoreSpreadKm) !== saved.maxStoreSpreadKm ||
      Number(draft.checkoutHoldMinutes) !== saved.checkoutHoldMinutes ||
      Number(draft.checkoutReconciliationGraceMinutes) !== saved.checkoutReconciliationGraceMinutes ||
      Number(draft.storeResponseTimeoutMinutes) !== saved.storeResponseTimeoutMinutes ||
      Number(draft.bulkResponseTimeoutMinutes) !== saved.bulkResponseTimeoutMinutes ||
      !tiersEqual(draft.deliveryFeeTiers, saved.deliveryFeeTiers) ||
      timeInputToMinute(draft.orderingOpens) !== saved.orderingOpensMinute ||
      timeInputToMinute(draft.orderingCloses, true) !== saved.orderingClosesMinute);

  async function handleSaveDelivery() {
    if (!draft || isSaving) return;
    if ([draft.flatDeliveryFee, draft.handlingFee].some((fee) => fee.trim() === '' || !Number.isFinite(Number(fee)) || Number(fee) < 0)) {
      setSaveError('Enter an actual delivery and handling price. Use 0 for a free fee.');
      return;
    }
    if (saved?.freeDeliveryHandlingFee != null && (draft.freeDeliveryHandlingFee.trim() === '' || !Number.isFinite(Number(draft.freeDeliveryHandlingFee)) || Number(draft.freeDeliveryHandlingFee) < 0 || Math.abs(Number(draft.freeDeliveryHandlingFee) * 100 - Math.round(Number(draft.freeDeliveryHandlingFee) * 100)) > 0.000001)) {
      setSaveError('Enter a handling fee for free delivery with at most two decimal places.');
      return;
    }
    const minutes = Number(draft.estimatedDeliveryMinutes);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 240) {
      setSaveError('Enter a delivery estimate between 1 and 240 whole minutes.');
      return;
    }
    const orderingOpensMinute = timeInputToMinute(draft.orderingOpens);
    const orderingClosesMinute = timeInputToMinute(draft.orderingCloses, true);
    if (orderingOpensMinute === null || orderingClosesMinute === null) {
      setSaveError('Enter both ordering hours.');
      return;
    }
    if (orderingOpensMinute >= orderingClosesMinute) {
      setSaveError('Ordering must open before it closes. The window cannot cross midnight.');
      return;
    }
    const responseMinutes = Number(draft.storeResponseTimeoutMinutes);
    if (!Number.isInteger(responseMinutes) || responseMinutes < 3 || responseMinutes > 120) {
      setSaveError('Enter a store response time between 3 and 120 whole minutes.');
      return;
    }
    const bulkMinutes = Number(draft.bulkResponseTimeoutMinutes);
    if (!Number.isInteger(bulkMinutes) || bulkMinutes < 5 || bulkMinutes > 240) {
      setSaveError('Enter a bulk order response time between 5 and 240 whole minutes.');
      return;
    }
    setIsSaving(true);
    setSaveError(null);
    try {
      const res = await fetch('/api/delivery-settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          flatDeliveryFee: Number(draft.flatDeliveryFee),
          freeDeliveryEnabled: draft.freeDeliveryEnabled,
          freeDeliveryThreshold: Number(draft.freeDeliveryThreshold),
          handlingFee: Number(draft.handlingFee),
          ...(saved?.freeDeliveryHandlingFee != null ? { freeDeliveryHandlingFee: Number(draft.freeDeliveryHandlingFee) } : {}),
          ...(saved?.feeDisplayAvailable ? {
            originalDeliveryFee: draft.originalDeliveryFee === '' ? null : Number(draft.originalDeliveryFee),
            originalHandlingFee: draft.originalHandlingFee === '' ? null : Number(draft.originalHandlingFee),
            deliveryFeeShowFree: draft.deliveryFeeShowFree,
            handlingFeeShowFree: draft.handlingFeeShowFree,
          } : {}),
          estimatedDeliveryMinutes: Number(draft.estimatedDeliveryMinutes),
          riderBasePayout: Number(draft.riderBasePayout),
          riderExtraStopPayout: Number(draft.riderExtraStopPayout),
          riderPerKmPayout: Number(draft.riderPerKmPayout),
          riderMaxPayout: Number(draft.riderMaxPayout),
          extraStopFee: Number(draft.extraStopFee),
          defaultDeliveryRadiusKm: Number(draft.defaultDeliveryRadiusKm),
          roadDistanceFactor: Number(draft.roadDistanceFactor),
          maxStoreSpreadKm: Number(draft.maxStoreSpreadKm),
          checkoutHoldMinutes: Number(draft.checkoutHoldMinutes),
          checkoutReconciliationGraceMinutes: Number(draft.checkoutReconciliationGraceMinutes),
          storeResponseTimeoutMinutes: Number(draft.storeResponseTimeoutMinutes),
          bulkResponseTimeoutMinutes: bulkMinutes,
          deliveryFeeTiers: draft.deliveryFeeTiers.map((tier) => ({ upToKm: Number(tier.upToKm), fee: Number(tier.fee) })),
          orderingOpensMinute,
          orderingClosesMinute,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Could not save delivery settings.');
      const next = body as DeliverySettings;
      setSaved(next);
      toast.success('Delivery settings saved', 'The next checkout uses them.');
      // The server sorts tiers; show them in the order they will apply.
      setDraft((current) => current && { ...current, deliveryFeeTiers: next.deliveryFeeTiers.map((tier) => ({ upToKm: String(tier.upToKm), fee: String(tier.fee) })) });
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save delivery settings.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
    <form id="settings-form" className="flex flex-col gap-6" onSubmit={(event) => {
      event.preventDefault();
      if (isDirty) void handleSaveDelivery();
    }}>
      <div>
        <h1 className="page-title">Settings</h1>
        <p className="text-sm text-muted">Your account and notification preferences.</p>
      </div>

      <div className="card p-6">
        <h3 className="mb-4 text-sm font-semibold text-ink">Founder account</h3>
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-full bg-accent" />
          <div>
            <p className="text-base font-semibold text-ink">Founder</p>
            <p className="text-sm text-muted">founder@flikk.app</p>
          </div>
        </div>
      </div>

      <div className="card p-6">
        <h3 className="mb-4 text-sm font-semibold text-ink">Notifications</h3>
        <div className="flex flex-col gap-4">
          {NOTIFICATION_PREFS.map((pref) => (
            <div key={pref.key} className="flex items-center justify-between gap-4 border-b border-border pb-4 last:border-0 last:pb-0">
              <div>
                <p className="text-sm font-medium text-ink">{pref.label}</p>
                <p className="text-xs text-muted">{pref.description}</p>
              </div>
              <ToggleSwitch checked={prefs[pref.key]} onChange={() => setPrefs((p) => ({ ...p, [pref.key]: !p[pref.key] }))} />
            </div>
          ))}
        </div>
      </div>

      <div className="card p-6">
        <h3 className="mb-1 text-sm font-semibold text-ink">Delivery &amp; fees</h3>
        <p className="mb-4 text-xs text-muted">
          Applies to every customer order right now — the next checkout uses whatever is saved here, no app release needed.
        </p>

        {!draft ? (
          <p className="text-sm text-muted">{saveError ?? 'Loading…'}</p>
        ) : (
          <div className="flex flex-col gap-4">
            {([
              ['checkoutHoldMinutes', 'Online checkout hold', 16, 60, 'Time to complete payment. New checkouts use this value.'],
              ['checkoutReconciliationGraceMinutes', 'Payment confirmation grace', 5, 120, 'Time to reconcile delayed payment before releasing reserved stock.'],
            ] as const).map(([key, label, min, max, description]) => (
              <div key={key} className="flex items-center justify-between gap-4 border-b border-border pb-4">
                <div><label htmlFor={key} className="text-sm font-medium text-ink">{label}</label><p className="text-xs text-muted">{description}</p></div>
                <div className="flex items-center gap-2 rounded-xl border border-border px-3 py-2">
                  <input id={key} type="number" min={min} max={max} step={1} value={draft[key]} onChange={event => setDraft({ ...draft, [key]: event.target.value })} className="w-16 bg-transparent text-sm font-semibold text-ink outline-none" />
                  <span className="text-sm text-muted">min</span>
                </div>
              </div>
            ))}
            <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <label htmlFor="delivery-estimate" className="text-sm font-medium text-ink">Estimated delivery time</label>
                <p className="text-xs text-muted">One estimate for the home header, products and cart. New orders keep the time saved when placed.</p>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-border px-3 py-2">
                <input id="delivery-estimate" type="number" min={1} max={240} step={1}
                  value={draft.estimatedDeliveryMinutes}
                  onChange={(event) => setDraft({ ...draft, estimatedDeliveryMinutes: event.target.value })}
                  className="w-16 bg-transparent text-sm font-semibold text-ink outline-none" />
                <span className="text-sm text-muted">min</span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <label htmlFor="store-response" className="text-sm font-medium text-ink">Store response time</label>
                <p className="text-xs text-muted">
                  A new order the shop has not accepted within this time is cancelled automatically (reason &ldquo;store did not
                  respond&rdquo;), its stock released and any payment refunded. The partner app counts down the same time.
                </p>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-border px-3 py-2">
                <input id="store-response" type="number" min={3} max={120} step={1}
                  value={draft.storeResponseTimeoutMinutes}
                  onChange={(event) => setDraft({ ...draft, storeResponseTimeoutMinutes: event.target.value })}
                  className="w-16 bg-transparent text-sm font-semibold text-ink outline-none" />
                <span className="text-sm text-muted">min</span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <label htmlFor="bulk-response" className="text-sm font-medium text-ink">Bulk order response time</label>
                <p className="text-xs text-muted">
                  Same rule for bulk chicken orders (products with cut sizes, over their bulk kg): the shop gets this long
                  to check it can supply the order and accept it, before it is cancelled automatically.
                </p>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-border px-3 py-2">
                <input id="bulk-response" type="number" min={5} max={240} step={1}
                  value={draft.bulkResponseTimeoutMinutes}
                  onChange={(event) => setDraft({ ...draft, bulkResponseTimeoutMinutes: event.target.value })}
                  className="w-16 bg-transparent text-sm font-semibold text-ink outline-none" />
                <span className="text-sm text-muted">min</span>
              </div>
            </div>
            <div className="flex flex-col gap-3 border-b border-border pb-4">
              <div>
                <p className="text-sm font-medium text-ink">Ordering hours (IST)</p>
                <p className="text-xs text-muted">
                  Customers can place orders between these times every day. Outside them the app shows the reopening
                  time and checkout is refused. A closing time of 12:00 AM means midnight.
                </p>
              </div>
              {([
                ['orderingOpens', 'Opens at'],
                ['orderingCloses', 'Closes at'],
              ] as const).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between gap-4">
                  <label htmlFor={key} className="text-sm text-ink">{label}</label>
                  <input id={key} type="time" step={60} required
                    value={draft[key]}
                    onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                    className="rounded-xl border border-border bg-transparent px-3 py-2 text-sm font-semibold text-ink outline-none" />
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-3 border-b border-border pb-4">
              <div>
                <p className="text-sm font-medium text-ink">Delivery area</p>
                <p className="text-xs text-muted">
                  A shop delivers up to its own radius (set on the store&apos;s page) or this default. Distance is the straight
                  line × the road factor, because rivers and backwaters make real roads longer.
                </p>
              </div>
              {([
                ['defaultDeliveryRadiusKm', 'Default delivery radius', 'km', 0.5, 50, 0.5],
                ['roadDistanceFactor', 'Road distance factor', '×', 1, 3, 0.05],
                ['maxStoreSpreadKm', 'Max distance between shops in one order', 'km', 0, 50, 0.5],
              ] as const).map(([key, label, unit, min, max, step]) => (
                <div key={key} className="flex items-center justify-between gap-4">
                  <label htmlFor={key} className="text-sm text-ink">
                    {label}
                    {key === 'maxStoreSpreadKm' && <span className="block text-xs text-muted">0 = no limit</span>}
                  </label>
                  <div className="flex items-center gap-1 rounded-xl border border-border px-3 py-2">
                    <input id={key} type="number" min={min} max={max} step={step}
                      value={draft[key]}
                      onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                      className="w-16 bg-transparent text-sm font-semibold text-ink outline-none" />
                    <span className="text-sm text-muted">{unit}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-3 border-b border-border pb-4">
              <div>
                <p className="text-sm font-medium text-ink">Delivery fee by distance</p>
                <p className="text-xs text-muted">
                  Priced by road distance to the farthest shop in the order. Past the last tier, the last tier&apos;s fee applies.
                </p>
              </div>
              {draft.deliveryFeeTiers.map((tier, index) => (
                <div key={index} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm text-ink">
                    <span>Up to</span>
                    <div className="flex items-center gap-1 rounded-xl border border-border px-3 py-2">
                      <input aria-label={`Tier ${index + 1} distance`} type="number" min={0.1} max={50} step={0.5}
                        value={tier.upToKm}
                        onChange={(e) => setDraft({ ...draft, deliveryFeeTiers: draft.deliveryFeeTiers.map((t, i) => i === index ? { ...t, upToKm: e.target.value } : t) })}
                        className="w-12 bg-transparent text-sm font-semibold text-ink outline-none" />
                      <span className="text-sm text-muted">km</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 rounded-xl border border-border px-3 py-2">
                      <span className="text-sm text-muted">₹</span>
                      <input aria-label={`Tier ${index + 1} fee`} type="number" min={0}
                        value={tier.fee}
                        onChange={(e) => setDraft({ ...draft, deliveryFeeTiers: draft.deliveryFeeTiers.map((t, i) => i === index ? { ...t, fee: e.target.value } : t) })}
                        className="w-14 bg-transparent text-sm font-semibold text-ink outline-none" />
                    </div>
                    <button type="button" aria-label={`Remove tier ${index + 1}`}
                      onClick={() => setDraft({ ...draft, deliveryFeeTiers: draft.deliveryFeeTiers.filter((_, i) => i !== index) })}
                      className="rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:text-red-600">Remove</button>
                  </div>
                </div>
              ))}
              {draft.deliveryFeeTiers.length < 10 && (
                <button type="button"
                  onClick={() => setDraft({ ...draft, deliveryFeeTiers: [...draft.deliveryFeeTiers, { upToKm: '', fee: '' }] })}
                  className="self-start rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-ink">+ Add tier</button>
              )}
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
              <div>
                <label htmlFor="extraStopFee" className="text-sm font-medium text-ink">Extra store fee</label>
                <p className="text-xs text-muted">
                  Charged to the customer for each store after the first in a multi-store order. Waived with free delivery.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-xl border border-border px-3 py-2">
                <span className="text-sm text-muted">₹</span>
                <input
                  id="extraStopFee"
                  type="number"
                  min={0}
                  step="0.01"
                  value={draft.extraStopFee}
                  onChange={(e) => setDraft({ ...draft, extraStopFee: e.target.value })}
                  className="w-16 bg-transparent text-sm font-semibold text-ink outline-none"
                />
              </div>
            </div>

            <div className="space-y-4 border-t border-border pt-4">
              <div>
                <p className="text-sm font-medium text-ink">Checkout fees</p>
                <p className="text-xs text-muted">Enter an actual price for each fee. Add a higher original price only when you want it crossed out in the customer bill.</p>
              </div>
              {!saved?.feeDisplayAvailable && <p className="text-sm text-muted">Original prices require the fee-display database update. Actual prices can still be saved.</p>}
              {(['delivery', 'handling'] as const).map((fee) => {
                const actualKey = fee === 'delivery' ? 'flatDeliveryFee' : 'handlingFee';
                const freeKey = fee === 'delivery' ? 'deliveryFeeShowFree' : 'handlingFeeShowFree';
                const label = fee === 'delivery' ? 'Delivery' : 'Handling';
                const actual = Number(draft[actualKey]);
                const distancePricing = fee === 'delivery' && draft.deliveryFeeTiers.length > 0;
                return <div key={fee} className="space-y-4 rounded-xl bg-gray-50 p-4">
                  <p className="text-sm font-semibold text-ink">{label} fee</p>
                  {fee === 'delivery' && <label className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink">
                    Delivery pricing
                    <select aria-label="Delivery pricing" value={distancePricing ? 'distance' : 'fixed'}
                      onChange={(event) => setDraft({ ...draft, deliveryFeeTiers: event.target.value === 'fixed' ? [] : [{ upToKm: '1', fee: draft.flatDeliveryFee }] })}
                      className="rounded-lg border border-border bg-white px-3 py-2 text-sm">
                      <option value="fixed">Fixed price</option>
                      <option value="distance">By distance</option>
                    </select>
                  </label>}
                  <div className="grid grid-cols-2 gap-3">
                    <label className="min-w-0 space-y-1.5 text-xs font-medium text-muted">
                      <span className="block">Regular comparison · automatic</span>
                      <input aria-label={`${label} original fee`} type="text" readOnly
                        value={fee === 'delivery' ? 'Actual regular distance fee when waived' : 'No manual comparison'}
                        className="w-full rounded-lg border border-border bg-slate-100 px-3 py-2.5 text-sm text-muted" />
                    </label>
                    <label className="min-w-0 space-y-1.5 text-xs font-medium text-muted">
                      <span className="block">{fee === 'handling' ? 'When delivery is paid (₹)' : distancePricing ? 'Fallback actual price (₹)' : 'Actual price (₹)'}</span>
                      <input aria-label={`${label} actual fee`} type="number" required min={0} max={99999999.99} step="0.01" placeholder="0.00"
                        value={draft[actualKey]} onChange={(event) => setDraft({ ...draft, [actualKey]: event.target.value })}
                        className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm text-ink" />
                    </label>
                  </div>
                  {fee === 'handling' && <div className="space-y-2">
                    <label className="block space-y-1.5 text-xs font-medium text-muted">
                      <span className="block">When delivery is free (₹)</span>
                      <input aria-label="Handling fee when delivery is free" type="number" required min={0} max={99999999.99} step="0.01"
                        disabled={saved?.freeDeliveryHandlingFee == null} value={draft.freeDeliveryHandlingFee}
                        onChange={(event) => setDraft({ ...draft, freeDeliveryHandlingFee: event.target.value })}
                        className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm text-ink disabled:opacity-50" />
                    </label>
                    <p className="text-xs text-muted">Applies whenever the final delivery fee is ₹0, including the first-three-orders offer. Otherwise the paid-delivery handling price applies.</p>
                    {saved?.freeDeliveryHandlingFee != null && draft.freeDeliveryHandlingFee !== '' && <p className="text-sm text-ink" aria-label="Free-delivery handling bill preview">
                      Free-delivery handling:
                      <span className="font-semibold">{Number(draft.freeDeliveryHandlingFee) === 0 && draft.handlingFeeShowFree ? 'FREE' : `₹${Number(draft.freeDeliveryHandlingFee).toFixed(2)}`}</span>
                    </p>}
                    {saved?.freeDeliveryHandlingFee == null && <p className="text-sm text-muted">Apply the conditional-handling database update to enable this setting. The existing handling fee remains active until then.</p>}
                  </div>}
                  {distancePricing ? <p className="text-xs text-muted">Distance pricing is active: the tier prices above are the actual charges. Choose Fixed price to charge the actual price entered here instead. Free-delivery rules still apply.</p> :
                    <p className="text-sm text-ink" aria-label={`${label} bill preview`}>
                      Preview:
                      <span className="font-semibold">{draft[actualKey] === '' ? 'Enter actual price' : actual === 0 && draft[freeKey] ? 'FREE' : `₹${actual.toFixed(2)}`}</span>
                    </p>}
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm text-ink">Show FREE when {fee} fee is ₹0</span>
                    <ToggleSwitch label={`Show FREE for ${fee} fee`} checked={draft[freeKey]} disabled={!saved?.feeDisplayAvailable} onChange={() => setDraft({ ...draft, [freeKey]: !draft[freeKey] })} />
                  </div>
                  <p className="text-xs text-muted">Set the actual price to 0 to waive this fee. A delivery waiver compares only against its regular distance charge.</p>
                </div>;
              })}
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
              <div>
                <p className="text-sm font-medium text-ink">Free delivery</p>
                <p className="text-xs text-muted">Waive the fee once an order&apos;s item total crosses the threshold below.</p>
              </div>
              <ToggleSwitch
                checked={draft.freeDeliveryEnabled}
                onChange={() => setDraft({ ...draft, freeDeliveryEnabled: !draft.freeDeliveryEnabled })}
              />
            </div>

            {draft.freeDeliveryEnabled && (
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm font-medium text-ink">Free-delivery threshold</p>
                <div className="flex items-center gap-1 rounded-xl border border-border px-3 py-2">
                  <span className="text-sm text-muted">₹</span>
                  <input
                    type="number"
                    min={0}
                    value={draft.freeDeliveryThreshold}
                    onChange={(e) => setDraft({ ...draft, freeDeliveryThreshold: e.target.value })}
                    className="w-16 bg-transparent text-sm font-semibold text-ink outline-none"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
              <div>
                <label htmlFor="riderBasePayout" className="text-sm font-medium text-ink">Rider pay per delivery</label>
                <p className="text-xs text-muted">
                  For each order or multi-store trip the rider earns exactly this amount; the rest of the delivery fee stays with
                  Gloceries (e.g. ₹30 fee, ₹25 here: rider ₹25, Gloceries ₹5). Set to 0 to pay riders exactly the delivery fee the
                  customer paid.
                  {draft.riderBasePayout !== '' && Number(draft.riderBasePayout) > 0 && draft.deliveryFeeTiers.length > 0 && (
                    <> You keep {draft.deliveryFeeTiers.map((tier) => `₹${Math.max(0, Number(tier.fee) - Number(draft.riderBasePayout))}`).join(' / ')} per delivery on your fee tiers.</>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-xl border border-border px-3 py-2">
                <span className="text-sm text-muted">₹</span>
                <input
                  id="riderBasePayout"
                  type="number"
                  min={0}
                  step="0.01"
                  value={draft.riderBasePayout}
                  onChange={(e) => setDraft({ ...draft, riderBasePayout: e.target.value })}
                  className="w-16 bg-transparent text-sm font-semibold text-ink outline-none"
                />
              </div>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
              <div>
                <label htmlFor="riderExtraStopPayout" className="text-sm font-medium text-ink">Rider payout per extra store</label>
                <p className="text-xs text-muted">
                  Added on top of the rider pay for each store after the first on a multi-store trip. Leave at 0 to pass the
                  customer&apos;s extra-store fee to the rider instead. Applies only when rider pay per delivery or per km is above 0.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-xl border border-border px-3 py-2">
                <span className="text-sm text-muted">₹</span>
                <input
                  id="riderExtraStopPayout"
                  type="number"
                  min={0}
                  step="0.01"
                  value={draft.riderExtraStopPayout}
                  onChange={(e) => setDraft({ ...draft, riderExtraStopPayout: e.target.value })}
                  className="w-16 bg-transparent text-sm font-semibold text-ink outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
              <div>
                <label htmlFor="riderPerKmPayout" className="text-sm font-medium text-ink">Rider pay per km</label>
                <p className="text-xs text-muted">
                  When above 0 the rider earns rider pay per delivery plus this much for each full road km from the farthest shop to the
                  customer, whatever delivery fee the customer paid (free delivery included). Tips always go to the rider in full on
                  top. Set to 0 to use only the rules above.
                  {Number(draft.riderPerKmPayout) > 0 && (
                    <> A 3 km delivery pays ₹{cappedPay(draft, 3)}.</>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-xl border border-border px-3 py-2">
                <span className="text-sm text-muted">₹</span>
                <input
                  id="riderPerKmPayout"
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={draft.riderPerKmPayout}
                  onChange={(e) => setDraft({ ...draft, riderPerKmPayout: e.target.value })}
                  className="w-16 bg-transparent text-sm font-semibold text-ink outline-none"
                />
                <span className="text-sm text-muted">/km</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
              <div>
                <label htmlFor="riderMaxPayout" className="text-sm font-medium text-ink">Rider pay cap</label>
                <p className="text-xs text-muted">
                  The most a delivery can pay before extra-store pay and tips, however far it is. Set to 0 for no cap.
                  {Number(draft.riderMaxPayout) > 0 && Number(draft.riderPerKmPayout) > 0 && (
                    <> Pays ₹{cappedPay(draft, 0)} under 1 km, ₹{cappedPay(draft, 1)} at 1 km, ₹{cappedPay(draft, 2)} at 2 km,
                      ₹{cappedPay(draft, 3)} at 3 km, ₹{cappedPay(draft, 10)} at 10 km.</>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-xl border border-border px-3 py-2">
                <span className="text-sm text-muted">₹</span>
                <input
                  id="riderMaxPayout"
                  type="number"
                  min={0}
                  max={1000}
                  step="1"
                  value={draft.riderMaxPayout}
                  onChange={(e) => setDraft({ ...draft, riderMaxPayout: e.target.value })}
                  className="w-16 bg-transparent text-sm font-semibold text-ink outline-none"
                />
              </div>
            </div>

            {saveError && <p className="text-xs font-medium text-red-600">{saveError}</p>}

            <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
              {isDirty && !isSaving && <span className="text-xs text-muted">Unsaved changes</span>}
              {saved && !isDirty && !isSaving && !saveError && <span role="status" className="text-xs text-green-700">Changes saved</span>}
              <button
                type="button"
                disabled={!isDirty || isSaving}
                onClick={handleSaveDelivery}
                className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-40 hover:bg-brand-strong"
              >
                {isSaving ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </div>
        )}
      </div>

      <DeliveryWindowsCard />
      <OrderSlaCard />
      <CommissionSettingsCard />
    </form>
    {/* Outside the fee form: it has its own save button and customer search. */}
    <WelcomeOfferSettings onApplyFixedPricing={() => setDraft(current => current ? { ...current, flatDeliveryFee: '27', handlingFee: '6.7', freeDeliveryHandlingFee: '9', extraStopFee: '0', deliveryFeeTiers: [] } : current)} />
    </div>
  );
}
