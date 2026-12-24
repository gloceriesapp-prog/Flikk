"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Tracking } from "@/lib/api";
import { account, type AccountError } from "@/lib/accountClient";
import { formatRupees } from "@/lib/pricing";
import { CANCEL_REASONS, STAGES, canCancel, delayedLeg, isTerminal, mergeLive, overallStatus, type Leg } from "@/lib/tracking";
import { PageHeader } from "@/components/layout/PageHeader";

const POLL_MS = 15_000;

const time = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : null;

// Status-only tracking (4 stages), like the app's track screen without the map.
// Polls the backend's /live read every 15 s while the tab is visible and the
// delivery isn't finished; cancelling goes through the backend's own rules.
export function OrderTracker({ initial, justPlaced }: { initial: Tracking; justPlaced: boolean }) {
  const router = useRouter();
  const [legs, setLegs] = useState<Leg[]>(initial.legs);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keepWaiting, setKeepWaiting] = useState(false);

  const status = overallStatus(legs);
  const done = legs.every((l) => isTerminal(l.status));
  const livePath = `${initial.kind === "trip" ? "trips" : "orders"}/${initial.id}/live`;

  useEffect(() => {
    if (done) return;
    const poll = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const live = await account<Partial<Leg> & { orders?: Partial<Leg>[] }>(livePath);
        setLegs((current) => mergeLive(current, initial.kind === "trip" ? (live.orders ?? []) : [live]));
      } catch {
        // network blip: next tick retries
      }
    };
    const timer = setInterval(poll, POLL_MS);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [done, livePath, initial.kind]);

  // After a cancel, re-read the full detail (refund status, every shop).
  const reload = async () => {
    const path = `${initial.kind === "trip" ? "trips" : "orders"}/${initial.id}`;
    const fresh = await account<Leg & { orders?: Leg[] }>(path).catch(() => null);
    if (fresh) setLegs(initial.kind === "trip" ? (fresh.orders ?? legs) : [fresh]);
    router.refresh();
  };

  const run = async (call: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await call();
      setCancelOpen(false);
      await reload();
    } catch (e) {
      // The request may still have landed: show the backend's reason and refresh.
      setError((e as AccountError).message);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const cancel = () =>
    reason &&
    run(() =>
      initial.kind === "trip"
        ? account(`trips/${initial.id}/cancel`, { reason })
        : account(`orders/${initial.id}/status`, { status: "cancelled", reason }, "PATCH"),
    );

  const late = delayedLeg(legs);
  const stage = STAGES.findIndex((s) => s.status === status);
  const rider = legs.find((l) => l.riders)?.riders ?? null;
  const eta = legs.map((l) => l.estimated_delivery_at).filter(Boolean).sort().pop();
  const number = legs[0]?.order_number;

  return (
    <main className="min-h-dvh bg-surface pb-10">
      <PageHeader title={number ? `Order #${number}` : "Track order"} />

      {justPlaced && status !== "cancelled" && (
        <p role="status" className="rise m-4 rounded-2xl bg-success/10 p-4 text-[14px] font-bold text-success">
          🎉 Order placed! The shop is packing it now.
        </p>
      )}

      <section className="m-4 rounded-2xl bg-white p-4" aria-label="Status">
        {status === "cancelled" || status === "failed" ? (
          <>
            <p className="text-[18px] font-extrabold text-danger">{status === "cancelled" ? "Order cancelled" : "Delivery failed"}</p>
            {legs.find((l) => l.cancel_reason)?.cancel_reason && <p className="mt-1 text-[13.5px] text-ink-3">{legs.find((l) => l.cancel_reason)!.cancel_reason}</p>}
            {initial.paymentMethod === "online" && (
              <p className="mt-2 text-[13px] text-ink-3">
                Refund: {legs.map((l) => l.refund_status).find(Boolean)?.replace(/_/g, " ") ?? "started automatically"}. Paid online amounts go back to the same account.
              </p>
            )}
          </>
        ) : (
          <>
            <p className="text-[18px] font-extrabold">{STAGES[stage]?.label ?? status}</p>
            {status !== "delivered" && eta && <p className="mt-0.5 text-[13.5px] text-ink-3">Arriving by {time(eta)}</p>}
            <ol className="mt-4 space-y-3">
              {STAGES.map((s, i) => (
                <li key={s.status} className="flex items-center gap-3">
                  <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] font-bold ${i <= stage ? "bg-success text-white" : "bg-mist text-ink-4"}`}>{i <= stage ? "✓" : i + 1}</span>
                  <span className={`text-[14.5px] ${i <= stage ? "font-bold" : "text-ink-3"}`}>{s.label}</span>
                </li>
              ))}
            </ol>
          </>
        )}
        {!done && <p className="mt-4 text-[12px] text-ink-4">Updates automatically.</p>}
      </section>

      {late && !keepWaiting && (
        <section className="m-4 rounded-2xl border border-gold/50 bg-white p-4" aria-label="Delay">
          <p className="text-[15px] font-bold">Your order is taking longer than usual</p>
          <p className="mt-1 text-[13.5px] text-ink-3">Keep waiting, or cancel now for a full refund.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => setKeepWaiting(true)} className="h-11 flex-1 rounded-xl border border-line text-[14px] font-bold">Keep waiting</button>
            <button type="button" disabled={busy} onClick={() => run(() => account(`orders/${late.id}/cancel-delayed`, {}))} className="h-11 flex-1 rounded-xl bg-danger text-[14px] font-bold text-white disabled:opacity-50">
              Cancel &amp; refund
            </button>
          </div>
        </section>
      )}

      {rider && status === "out_for_delivery" && (
        <section className="m-4 flex items-center justify-between rounded-2xl bg-white p-4" aria-label="Rider">
          <div>
            <p className="text-[12px] text-ink-3">Your delivery partner</p>
            <p className="text-[15px] font-bold">{rider.name}</p>
          </div>
          <a href={`tel:${rider.phone}`} className="press flex h-10 items-center rounded-xl bg-action px-4 text-[14px] font-bold text-white">Call</a>
        </section>
      )}

      {legs.map((leg) => (
        <section key={leg.id} className="m-4 rounded-2xl bg-white p-4" aria-label={leg.stores?.name ?? "Shop"}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="truncate text-[15px] font-bold">{leg.stores?.name ?? "Local store"}</h2>
            {initial.kind === "trip" && <span className="shrink-0 text-[12px] font-semibold text-ink-3">{STAGES.find((s) => s.status === leg.status)?.label ?? leg.status.replace(/_/g, " ")}</span>}
          </div>
          <ul className="mt-2 space-y-1.5">
            {(leg.order_items ?? []).map((item, i) => (
              <li key={i} className="flex justify-between gap-3 text-[13.5px]">
                <span className="min-w-0 text-ink-2">
                  {item.quantity} × {item.product_name_at_order ?? item.products?.name ?? "Item"}
                  {item.unit_at_order && <span className="text-ink-4"> · {item.unit_at_order}</span>}
                </span>
                {item.unit_price_at_order != null && <span className="shrink-0">{formatRupees(item.unit_price_at_order * item.quantity)}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section className="m-4 rounded-2xl bg-white p-4 text-[14px]" aria-label="Payment and address">
        {initial.deliveryFee != null && (
          <p className="flex justify-between"><span className="text-ink-3">Delivery fee</span><span>{initial.deliveryFee ? formatRupees(initial.deliveryFee) : "FREE"}</span></p>
        )}
        {initial.total != null && (
          <p className="mt-1 flex justify-between text-[16px] font-extrabold"><span>Total</span><span>{formatRupees(initial.total)}</span></p>
        )}
        {initial.paymentMethod && <p className="mt-1 text-[13px] text-ink-3">Paid by {initial.paymentMethod === "cod" ? "cash on delivery" : "online payment"}</p>}
        {initial.address && (
          <p className="mt-3 border-t border-line pt-3 text-[13px] text-ink-3">
            Delivering to <b className="text-ink">{initial.address.label ?? initial.address.recipient_name}</b> · {[initial.address.line1, initial.address.landmark].filter(Boolean).join(", ")}
          </p>
        )}
      </section>

      {error && <p role="alert" className="mx-4 rounded-lg bg-danger/10 px-3 py-2 text-[13px] font-semibold text-danger">{error}</p>}

      {canCancel(legs) && !cancelOpen && (
        <button type="button" onClick={() => setCancelOpen(true)} className="mx-4 mt-2 h-11 w-[calc(100%-32px)] rounded-xl border border-danger/40 text-[14px] font-bold text-danger">
          Cancel order
        </button>
      )}

      {cancelOpen && (
        <section className="m-4 rounded-2xl bg-white p-4" aria-label="Cancel order">
          <p className="text-[15px] font-bold">Why are you cancelling?</p>
          <p className="mt-0.5 text-[12.5px] text-ink-3">Possible only until a rider picks it up.{initial.kind === "trip" ? " This cancels every shop in this order." : ""}</p>
          <div className="mt-3 space-y-2">
            {CANCEL_REASONS.map((r) => (
              <button key={r} type="button" aria-pressed={reason === r} onClick={() => setReason(r)} className={`w-full rounded-xl border px-3.5 py-3 text-left text-[14px] ${reason === r ? "border-action bg-action-soft font-bold" : "border-line"}`}>
                {r}
              </button>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => setCancelOpen(false)} className="h-11 flex-1 rounded-xl border border-line text-[14px] font-bold">Keep order</button>
            <button type="button" disabled={!reason || busy} onClick={cancel} className="h-11 flex-1 rounded-xl bg-danger text-[14px] font-bold text-white disabled:opacity-50">
              {busy ? "Cancelling…" : "Confirm cancel"}
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
