"use client";

import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { account } from "@/lib/accountClient";
import type { PaymentTarget } from "@/lib/checkout";
import { formatRupees } from "@/lib/pricing";
import { methodLabel, upiLaunchUrl, type PayMethod } from "@/lib/paymentMethods";

const CHECK_EVERY_MS = 4000;
const APP_WAIT_MS = 120_000; // like the app: then hand over to "Check again"

export type UpiEnd = { kind: "paid" } | { kind: "closed"; state: string; failed: boolean } | { kind: "timeout" } | { kind: "cancel" };

// Waits for a backend UPI request to be paid: shows its QR (computer) or
// sends the shopper to their UPI app (Android). Only the backend's recovery
// state ends it as paid; this screen never decides that itself.
export function UpiWait({ target, method, link, amountPaise, expiresAt, onEnd }: {
  target: PaymentTarget;
  method: PayMethod;
  link: string;
  amountPaise: number;
  expiresAt: string;
  onEnd: (end: UpiEnd) => void;
}) {
  const qr = method === "upi_qr";
  const [image, setImage] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const ended = useRef(false);
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });

  useEffect(() => {
    if (qr) void QRCode.toDataURL(link, { width: 480, margin: 1, errorCorrectionLevel: "M" }).then(setImage);
    else window.location.href = upiLaunchUrl(link, method);
  }, [qr, link, method]);

  useEffect(() => {
    const started = Date.now();
    const deadline = Math.min(Date.parse(expiresAt), qr ? Infinity : started + APP_WAIT_MS);
    let busy = false;
    const finish = (result: UpiEnd) => {
      if (ended.current) return;
      ended.current = true;
      end.current(result);
    };
    const check = async () => {
      if (busy || ended.current || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const r = await account<{ state: string; lastAttemptFailed?: boolean }>("payments/recovery", target);
        if (r.state === "paid") finish({ kind: "paid" });
        else if (r.state === "cancelled" || r.state === "expired") finish({ kind: "closed", state: r.state, failed: false });
        else if (r.state === "unpaid" && r.lastAttemptFailed) finish({ kind: "closed", state: r.state, failed: true });
      } catch {
        // network blip: try again on the next tick
      } finally {
        busy = false;
      }
      if (!ended.current && Date.now() >= deadline) finish({ kind: "timeout" });
    };
    const timer = setInterval(() => {
      setNow(Date.now());
      void check();
    }, CHECK_EVERY_MS);
    const second = setInterval(() => setNow(Date.now()), 1000);
    // Back from the UPI app: check at once instead of waiting for the tick.
    const onVisible = () => void check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      clearInterval(second);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [target, expiresAt, qr]);

  const left = Math.max(0, Math.floor((Date.parse(expiresAt) - now) / 1000));
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;

  return (
    <div role="dialog" aria-modal="true" aria-label="UPI payment" className="fixed inset-0 z-50 mx-auto flex max-w-[480px] flex-col items-center bg-white px-6 pt-[calc(28px+env(safe-area-inset-top))] text-center">
      <p className="text-[13px] font-semibold tracking-wide text-ink-4 uppercase">Amount to pay</p>
      <p className="mt-1 text-[34px] font-extrabold tracking-[-0.03em]">{formatRupees(amountPaise / 100)}</p>
      {qr ? (
        <>
          <div className="mt-6 grid h-[264px] w-[264px] place-items-center rounded-3xl border border-line p-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
            {image ? <img src={image} alt="UPI QR code for this order" className="h-full w-full" /> : <span className="text-[13px] text-ink-4">Preparing QR…</span>}
          </div>
          <p className="mt-5 text-[16px] font-bold">Scan with any UPI app</p>
          <p className="mt-1 text-[13.5px] text-ink-3">Open Google Pay, PhonePe, Paytm or your bank app and scan this code.</p>
        </>
      ) : (
        <>
          <div className="mt-8 grid h-20 w-20 place-items-center rounded-full bg-action-soft">
            <span className="h-9 w-9 animate-spin rounded-full border-4 border-action border-t-transparent" />
          </div>
          <p className="mt-5 text-[16px] font-bold">Complete the payment in {methodLabel(method).replace(/ UPI$/, "")}</p>
          <p className="mt-1 text-[13.5px] text-ink-3">Approve it with your UPI PIN, then come back here. We&apos;ll confirm it automatically.</p>
          <a href={upiLaunchUrl(link, method)} className="mt-5 text-[14px] font-bold text-action">Open UPI app again</a>
        </>
      )}
      <p className="mt-6 rounded-full bg-mist px-4 py-1.5 text-[13px] font-semibold text-ink-3">
        Waiting for payment · expires in {clock}
      </p>
      <button type="button" onClick={() => !ended.current && ((ended.current = true), onEnd({ kind: "cancel" }))} className="mt-auto mb-[calc(24px+env(safe-area-inset-bottom))] h-12 w-full rounded-xl border border-line text-[15px] font-bold">
        Choose another way to pay
      </button>
    </div>
  );
}
