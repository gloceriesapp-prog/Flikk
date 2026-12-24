"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Address, Me, PaymentAvailability } from "@/lib/api";
import { account, AccountError } from "@/lib/accountClient";
import { attemptKey, isCouponError, newAttemptId, placementFor, toCheckoutItems, type PaymentTarget } from "@/lib/checkout";
import type { Pin } from "@/lib/pin";
import { formatRupees } from "@/lib/pricing";
import { detectDevice, isValidUpiLink, methodLabel, paymentMethodFor, upiMethods, usesUpiLink, type PayMethod } from "@/lib/paymentMethods";
import { openRazorpay, type RazorpayOrder, type RazorpayResult } from "@/lib/razorpay";
import { clearCart, useCart } from "@/store/cart";
import { Icon } from "@/components/layout/Icon";
import { Notice } from "@/components/layout/Notice";
import { PageHeader } from "@/components/layout/PageHeader";
import { AddressForm } from "./AddressForm";
import { rememberUpiApp } from "@/lib/upiApps";
import { PaymentChooser } from "./PaymentChooser";
import { UpiWait, type UpiEnd } from "./UpiWait";

interface Quote {
  token: string;
  items: { store_id: string }[];
  bill: { itemTotal: number; originalItemTotal: number; deliveryFee: number; handlingFee: number; discountAmount: number; total: number; storeCount: number };
  minimumOrder?: { value: number; shortfall: number };
}
type UpiRequest = { target: PaymentTarget; method: PayMethod; link: string; amountPaise: number; expiresAt: string };
type Phase =
  | { kind: "idle" }
  | { kind: "busy"; label: string }
  | { kind: "upi"; request: UpiRequest }
  | { kind: "unpaid"; target: PaymentTarget; confirming: boolean; message: string };
interface UpiIntent { providerOrderId: string; providerPaymentId: string; intentUrl: string; amountPaise: number; expiresAt: string }

const noSubscribe = () => () => {};

const ATTEMPTS = "gloceries.checkout.attempts";
const PENDING = "gloceries.checkout.pending";
// Bill rules for the local cart are only a fallback display; the quote decides.
const NO_FEES = { flatDeliveryFee: 0, freeDeliveryEnabled: false, freeDeliveryThreshold: 0, handlingFee: 0, freeDeliveryHandlingFee: 0, originalHandlingFee: 0 };

// Same id for the same cart/address/method → the backend replays instead of
// creating a second order. Cleared once the order is paid or placed.
function attemptIdFor(key: string): string {
  const all = JSON.parse(sessionStorage.getItem(ATTEMPTS) ?? "{}") as Record<string, string>;
  all[key] ??= newAttemptId();
  sessionStorage.setItem(ATTEMPTS, JSON.stringify(all));
  return all[key];
}

export function CheckoutScreen({ me, addresses: initial, payments, pin }: { me: Me; addresses: Address[]; payments: PaymentAvailability; pin: Pin | null }) {
  const router = useRouter();
  const { lines } = useCart(NO_FEES);
  const items = useMemo(() => toCheckoutItems(lines), [lines]);
  const [addresses, setAddresses] = useState(initial);
  const [addressId, setAddressId] = useState(initial.find((a) => a.is_default)?.id ?? initial[0]?.id ?? null);
  const [adding, setAdding] = useState(initial.length === 0);
  const device = useSyncExternalStore(noSubscribe, () => detectDevice(navigator.userAgent), () => "desktop" as const);
  // Default like the app: UPI first when online payments are on, else COD.
  const [chosen, setChosen] = useState<PayMethod | null>(null);
  const method: PayMethod | null = chosen ?? upiMethods(device, payments)[0] ?? (payments.cod ? "cod" : null);
  // Open "Choose how to pay": for this cart, or for an already placed order.
  const [chooser, setChooser] = useState<{ target?: PaymentTarget } | null>(null);
  // Result of the last finished quote, tagged with what it was for.
  const [quoteResult, setQuoteResult] = useState<{ key: string; data?: Quote; message?: string }>({ key: "" });
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [quoteNonce, setQuoteNonce] = useState(0); // bump to re-fetch the bill
  // Coupon: the quote validates it (same backend rules as /promos/validate)
  // and returns the discount; a rejected code is dropped with its reason.
  const [promo, setPromo] = useState<string | null>(null);
  const [promoInput, setPromoInput] = useState("");
  const [promoError, setPromoError] = useState<string | null>(null);

  // Re-price whenever the cart or address changes; a quote is "loading"
  // until a result for the current cart + address arrives.
  const quoteKey = addressId && items.length ? `${addressId}|${quoteNonce}|${promo ?? ""}|${JSON.stringify(items)}` : "";
  useEffect(() => {
    if (!quoteKey) return;
    let live = true;
    account<Quote>("checkout/quote", { items, address_id: addressId, ...(promo ? { promo_code: promo } : {}) })
      .then((data) => {
        if (!live) return;
        setQuoteResult({ key: quoteKey, data });
        if (promo) setPromoError(null);
      })
      .catch((e: AccountError) => {
        if (!live) return;
        if (promo && isCouponError(e.code)) {
          setPromoError(e.message);
          setPromo(null); // re-quotes without the coupon
          return;
        }
        setQuoteResult({ key: quoteKey, message: e.message });
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- quoteKey captures items + address
  }, [quoteKey]);
  const quoteLoading = !!quoteKey && quoteResult.key !== quoteKey;
  const quote = quoteLoading ? undefined : quoteResult.data;
  const quoteError = quoteLoading ? null : (quoteResult.message ?? null);

  const done = (target: PaymentTarget) => {
    clearCart();
    sessionStorage.removeItem(PENDING);
    sessionStorage.removeItem(ATTEMPTS);
    router.replace("orderId" in target ? `/orders/${target.orderId}?placed=1` : `/orders/${target.tripId}?kind=trip&placed=1`);
    router.refresh();
  };

  // The backend's answer on an online order/trip decides what happens next:
  // never the payment window's own success/failure.
  const settle = async (target: PaymentTarget, failure?: string) => {
    setPhase({ kind: "busy", label: "Checking payment…" });
    try {
      const { state } = await account<{ state: string }>("payments/recovery", target);
      if (state === "paid") return done(target);
      if (state === "expired" || state === "cancelled") {
        // Stock was released; a fresh order is needed (new attempt id).
        sessionStorage.removeItem(PENDING);
        sessionStorage.removeItem(ATTEMPTS);
        setPlaceError("That checkout expired and nothing was charged. Place the order again; any amount debited is refunded automatically.");
        setQuoteNonce((n) => n + 1);
        return setPhase({ kind: "idle" });
      }
      if (state === "pending" || state === "reconciling") {
        return setPhase({ kind: "unpaid", target, confirming: true, message: "Your bank is still confirming this payment. You won't be charged twice." });
      }
      setPhase({ kind: "unpaid", target, confirming: false, message: failure ?? "Payment wasn't completed. Nothing was charged." });
    } catch (e) {
      setPhase({ kind: "unpaid", target, confirming: true, message: (e as Error).message });
    }
  };

  // A payment left open (tab closed or reloaded mid-UPI): ask the backend
  // where it stands instead of offering a blind retry.
  useEffect(() => {
    const pending = sessionStorage.getItem(PENDING);
    if (pending) queueMicrotask(() => void settle(JSON.parse(pending) as PaymentTarget));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once on mount
  }, []);

  // Online payment for an already placed order/trip, by the chosen method.
  const pay = async (target: PaymentTarget, how: PayMethod) => {
    sessionStorage.setItem(PENDING, JSON.stringify(target));
    let failure: string | undefined;
    try {
      if (usesUpiLink(how)) {
        setPhase({ kind: "busy", label: "Preparing UPI…" });
        const intent = await account<UpiIntent>("payments/upi-intent", target);
        if (!isValidUpiLink(intent.intentUrl, intent.amountPaise)) throw new Error("The UPI request doesn't match your order. Choose another way to pay.");
        return setPhase({ kind: "upi", request: { target, method: how, link: intent.intentUrl, amountPaise: intent.amountPaise, expiresAt: intent.expiresAt } });
      }
      setPhase({ kind: "busy", label: "Opening payment…" });
      const order = await account<RazorpayOrder>("payments/create-order", { ...target, provider: "razorpay" });
      const outcome = await openRazorpay(order, how);
      setPhase({ kind: "busy", label: "Confirming payment…" });
      if (outcome.kind === "success") {
        // Signed result → backend re-reads Razorpay. Any error here falls
        // through to recovery, which reconciles from Razorpay itself.
        const verified = await account<{ ok: boolean }>("payments/verify", { ...target, ...(outcome.result satisfies RazorpayResult) }).catch(() => null);
        if (verified?.ok) return done(target);
      } else if (outcome.kind === "failed") failure = outcome.reason;
    } catch (e) {
      const err = e as AccountError;
      // Expired / still-confirming cases are explained by recovery below.
      if (!["PAYMENT_NOT_PAYABLE", "PAYMENT_ORDER_EXPIRED", "PAYMENT_RECONCILING"].includes(err.code)) failure = err.message;
    }
    await settle(target, failure);
  };

  const onUpiEnd = (request: UpiRequest, end: UpiEnd) => {
    const { target, method: how } = request;
    if (end.kind === "paid") {
      // Paid through a specific app: it's on this phone, offer it first next time.
      if (how.startsWith("upi_app:")) rememberUpiApp(how.slice("upi_app:".length));
      return done(target);
    }
    void settle(target, end.kind === "closed" && end.failed ? "The UPI payment was declined or failed. Nothing was charged." : undefined);
  };

  const place = async (how: PayMethod) => {
    if (!quote || !addressId || phase.kind !== "idle") return;
    setPlaceError(null);
    setPhase({ kind: "busy", label: "Placing order…" });
    const payment_method = paymentMethodFor(how);
    try {
      const attempt_id = attemptIdFor(attemptKey(items, addressId, payment_method, promo));
      const placement = placementFor(quote.items.map((i) => i.store_id));
      const body = { attempt_id, quote_token: quote.token, address_id: addressId, items, payment_method, ...(promo ? { promo_code: promo } : {}) };
      const target: PaymentTarget =
        placement.kind === "order"
          ? { orderId: (await account<{ id: string }>("orders", { ...body, store_id: placement.storeId })).id }
          : { tripId: (await account<{ id: string }>("trips", body)).id };
      if (payment_method === "cod") return done(target);
      await pay(target, how);
    } catch (e) {
      const err = e as AccountError;
      if (err.status === 401) return router.replace("/login?next=/checkout");
      setPhase({ kind: "idle" });
      setPlaceError(err.message);
      // Bill changed/expired (or a price moved): fetch the new one to review.
      if (err.code === "QUOTE_CHANGED" || err.code === "PRICE_CHANGED") setQuoteNonce((n) => n + 1);
      if (promo && isCouponError(err.code)) {
        setPromoError(err.message);
        setPromo(null);
      }
    }
  };

  const switchToCod = async (target: PaymentTarget) => {
    setPhase({ kind: "busy", label: "Switching to cash on delivery…" });
    try {
      await account("payments/abandon", { ...target, action: "cod" });
      done(target);
    } catch (e) {
      const err = e as AccountError;
      if (err.code === "PAYMENT_CAPTURED") return done(target);
      if (err.code === "CHECKOUT_NOT_AWAITING_PAYMENT" || err.code === "CHECKOUT_WINDOW_CLOSED") return settle(target);
      setPhase({ kind: "unpaid", target, confirming: err.code === "PAYMENT_RECONCILING", message: err.message });
    }
  };

  // A row's "Pay via …" in Choose how to pay.
  const choose = (how: PayMethod) => {
    const target = chooser?.target;
    setChooser(null);
    setChosen(how);
    if (!target) return void place(how);
    return how === "cod" ? void switchToCod(target) : void pay(target, how);
  };

  if (lines.length === 0 && phase.kind !== "unpaid") {
    return (
      <main className="min-h-dvh bg-surface">
        <PageHeader title="Checkout" />
        <Notice icon="🛒" title="Your cart is empty" body="Add items to place an order.">
          <Link href="/" className="press mt-6 inline-flex h-11 items-center rounded-xl bg-action px-6 text-[14px] font-bold text-white">Start shopping</Link>
        </Notice>
      </main>
    );
  }

  const bill = quote?.bill;
  const short = quote?.minimumOrder?.shortfall ?? 0;
  const message = placeError ?? quoteError;
  const busy = phase.kind === "busy";
  const canPlace = !!bill && !!addressId && !adding && short <= 0 && phase.kind === "idle";
  const selected = addresses.find((a) => a.id === addressId);

  return (
    <main className="min-h-dvh bg-surface pb-36">
      <PageHeader title="Checkout" />

      {phase.kind === "unpaid" && (
        <section className="m-4 rounded-2xl border border-danger/30 bg-white p-4">
          <p className="text-[15px] font-bold">{phase.confirming ? "Confirming payment" : "Payment not completed"}</p>
          <p className="mt-1 text-[13.5px] text-ink-3">{phase.message}</p>
          <div className="mt-3 flex gap-2">
            {phase.confirming ? (
              // Money may be in flight: no new attempt or COD until it settles.
              <button type="button" onClick={() => settle(phase.target)} className="press h-11 flex-1 rounded-xl bg-action text-[14px] font-bold text-white">Check again</button>
            ) : (
              <>
                {/* Same order, any method again, or cash at the door (app: RecoveredPaymentMethods). */}
                <button type="button" onClick={() => setChooser({ target: phase.target })} className="press h-11 flex-1 rounded-xl bg-action text-[14px] font-bold text-white">Choose how to pay</button>
              </>
            )}
          </div>
        </section>
      )}

      <section className="m-4 rounded-2xl bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[16px] font-extrabold">Delivery address</h2>
          {!adding && <button type="button" onClick={() => setAdding(true)} className="text-[13.5px] font-bold text-action">+ Add new</button>}
        </div>
        {adding ? (
          <AddressForm
            name={me.name ?? ""}
            pin={pin}
            first={addresses.length === 0}
            onCancel={addresses.length ? () => setAdding(false) : undefined}
            onSaved={(address) => {
              setAddresses((list) => [address, ...list]);
              setAddressId(address.id);
              setAdding(false);
            }}
          />
        ) : (
          <div className="space-y-2">
            {addresses.map((address) => (
              <label key={address.id} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${address.id === addressId ? "border-action bg-action-soft/40" : "border-line"}`}>
                <input type="radio" name="address" className="mt-1 accent-[#155dfc]" checked={address.id === addressId} onChange={() => setAddressId(address.id)} />
                <span className="min-w-0">
                  <span className="block text-[14.5px] font-bold">{address.label} · {address.recipient_name}</span>
                  <span className="block text-[13px] text-ink-3">{[address.line1, address.landmark].filter(Boolean).join(", ")}</span>
                </span>
              </label>
            ))}
          </div>
        )}
      </section>

      <section className="m-4 rounded-2xl bg-white p-4" aria-label="Coupon">
        <h2 className="mb-3 text-[16px] font-extrabold">Coupon</h2>
        {promo ? (
          <div className="flex items-center justify-between rounded-xl border border-success/40 bg-success-soft px-3.5 py-3">
            <span className="text-[14px] font-bold text-success">
              {promo} applied{bill && bill.discountAmount > 0 ? ` · you save ${formatRupees(bill.discountAmount)}` : ""}
            </span>
            <button type="button" onClick={() => setPromo(null)} className="text-[13.5px] font-bold text-danger">Remove</button>
          </div>
        ) : (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const code = promoInput.trim().toUpperCase();
              if (!code) return;
              setPromoError(null);
              setPromo(code);
            }}
          >
            <input
              value={promoInput}
              onChange={(e) => setPromoInput(e.target.value)}
              placeholder="Enter coupon code"
              maxLength={40}
              autoCapitalize="characters"
              className="h-11 min-w-0 flex-1 rounded-xl border border-line px-3.5 text-[15px] uppercase outline-none focus:border-action"
            />
            <button type="submit" disabled={!promoInput.trim() || !addressId} className="h-11 rounded-xl border border-action px-4 text-[14px] font-bold text-action disabled:opacity-40">Apply</button>
          </form>
        )}
        {promoError && <p role="alert" className="mt-2 text-[13px] font-semibold text-danger">{promoError}</p>}
      </section>

      <section className="m-4 rounded-2xl bg-white p-4">
        <h2 className="mb-3 text-[16px] font-extrabold">Bill details</h2>
        {quoteLoading && <p className="text-[13.5px] text-ink-3">Checking prices and stock…</p>}
        {message && <p role="alert" className="mb-2 rounded-lg bg-danger/10 px-3 py-2 text-[13px] font-semibold text-danger">{message}</p>}
        {!addressId && !adding && <p className="text-[13.5px] text-ink-3">Add an address to see the final bill.</p>}
        {bill && (
          <dl className="space-y-1.5 text-[14px]">
            <Row label="Item total" value={formatRupees(bill.itemTotal)} strike={bill.originalItemTotal > bill.itemTotal ? formatRupees(bill.originalItemTotal) : undefined} />
            <Row label={bill.storeCount > 1 ? `Delivery (${bill.storeCount} shops)` : "Delivery fee"} value={bill.deliveryFee ? formatRupees(bill.deliveryFee) : "FREE"} />
            <Row label="Handling fee" value={formatRupees(bill.handlingFee)} />
            {bill.discountAmount > 0 && <Row label="Discount" value={`−${formatRupees(bill.discountAmount)}`} />}
            <div className="mt-2 flex justify-between border-t border-line pt-2 text-[16px] font-extrabold">
              <dt>To pay</dt>
              <dd>{formatRupees(bill.total)}</dd>
            </div>
          </dl>
        )}
        {short > 0 && <p className="mt-2 text-[13px] font-semibold text-danger">Add {formatRupees(short)} more to place this order.</p>}
      </section>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[480px] rounded-t-2xl bg-white px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] shadow-[0_-6px_18px_rgb(16_28_16/0.08)]">
        {selected && <p className="mb-2 truncate text-[12.5px] text-ink-3">Delivering to <b className="text-ink">{selected.label}</b> · {selected.line1}</p>}
        {method && (
          <button type="button" onClick={() => setChooser({})} className="mb-2.5 flex w-full items-center justify-between text-left">
            <span className="text-[12.5px] text-ink-3">
              Pay using <b className="text-[14px] text-ink">{methodLabel(method)}</b>
            </span>
            <span className="flex items-center text-[13px] font-bold text-action">Change <Icon name="chevronRight" size={16} strokeWidth={2.5} /></span>
          </button>
        )}
        {!method && <p className="mb-2 text-[13px] font-semibold text-danger">Ordering is paused right now. Please try again later.</p>}
        <button type="button" disabled={!canPlace || !method} onClick={() => method && place(method)} className="press flex h-13 w-full items-center justify-between rounded-xl bg-action px-4 text-white disabled:bg-ink/20">
          <span className="text-left">
            <span className="block text-[16px] leading-5 font-extrabold">{bill ? formatRupees(bill.total) : "—"}</span>
            <span className="block text-[11px] font-semibold opacity-80">TOTAL</span>
          </span>
          <span className="flex items-center gap-1 text-[15px] font-bold">
            {busy ? phase.label : method === "cod" ? "Place order" : "Pay now"} {!busy && <Icon name="chevronRight" size={18} strokeWidth={2.5} />}
          </span>
        </button>
      </div>

      {chooser && (
        <PaymentChooser
          device={device}
          availability={payments}
          amount={bill?.total ?? null}
          initial={method}
          onClose={() => setChooser(null)}
          onPay={choose}
        />
      )}
      {phase.kind === "upi" && <UpiWait {...phase.request} onEnd={(end) => onUpiEnd(phase.request, end)} />}
    </main>
  );
}

function Row({ label, value, strike }: { label: string; value: string; strike?: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-ink-3">{label}</dt>
      <dd>
        {strike && <s className="mr-1.5 text-ink-4">{strike}</s>}
        {value}
      </dd>
    </div>
  );
}
