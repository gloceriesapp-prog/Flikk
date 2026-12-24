"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { formatRupees } from "@/lib/pricing";
import { methodLabel, upiMethods, UPI_APPS, type Availability, type Device, type PayMethod } from "@/lib/paymentMethods";
import { useInstalledUpiApps } from "@/lib/upiApps";
import { Icon } from "@/components/layout/Icon";

// "Choose how to pay" — same groups and order as the app: UPI, Pay on
// Delivery, cards, more options. Tapping a row selects it; the selected row
// shows a tick and its own "Pay ₹X via …" button right underneath.
export function PaymentChooser({ device, availability, amount, initial, codAllowed = true, onPay, onClose }: {
  device: Device;
  availability: Availability;
  amount: number | null;
  initial: PayMethod | null;
  codAllowed?: boolean;
  onPay: (method: PayMethod) => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<PayMethod | null>(initial);
  const installed = useInstalledUpiApps(device === "android" && !!availability.online && !!availability.upi_intent);
  const upi = upiMethods(device, availability, installed.apps);
  const online = availability.online;
  const cod = availability.cod && codAllowed;

  const row = (method: PayMethod, logo: ReactNode, title: string, subtitle?: string) => (
    <div key={method}>
      <button
        type="button"
        onClick={() => setSelected(method)}
        aria-pressed={selected === method}
        className="flex min-h-16 w-full items-center gap-3.5 py-3.5 text-left"
      >
        <span className="grid h-[38px] w-[54px] shrink-0 place-items-center overflow-hidden rounded-md border border-[#E3E5E8] bg-white">{logo}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-semibold text-ink">{title}</span>
          {subtitle && <span className="mt-0.5 block text-[13px] text-ink-4">{subtitle}</span>}
        </span>
        <Tick on={selected === method} />
      </button>
      {selected === method && (
        <button
          type="button"
          onClick={() => onPay(method)}
          className="press mb-4 ml-[68px] flex min-h-[52px] w-[calc(100%-68px)] items-center justify-center rounded-2xl bg-action px-4 text-[16px] font-semibold text-white"
        >
          {method === "cod" ? "Place order" : `Pay ${amount != null ? formatRupees(amount) + " " : ""}via ${methodLabel(method)}`}
        </button>
      )}
    </div>
  );

  const upiRows = upi.map((method) => {
    if (method === "upi_qr") return row(method, <QrGlyph />, "Scan QR to pay", "Use any UPI app on your phone");
    if (method === "upi_any")
      return row(method, <UpiGlyph />, upi.length > 1 ? "Another UPI app" : "UPI app on this phone", "Pick from the UPI apps installed on your phone");
    if (method === "upi") return row(method, <Logo src="/payment/bhim.jpg" />, "UPI", "Google Pay, PhonePe, Paytm or UPI ID");
    const app = UPI_APPS.find((a) => method === `upi_app:${a.id}`)!;
    return row(method, <Logo src={app.logo} />, `${app.name} UPI`);
  });

  return (
    <div role="dialog" aria-modal="true" aria-label="Choose how to pay" className="fixed inset-0 z-50 mx-auto flex max-w-[480px] flex-col bg-[#F2F2F7]">
      <header className="flex items-center gap-3 px-4 pt-[calc(12px+env(safe-area-inset-top))] pb-2">
        <button type="button" onClick={onClose} aria-label="Back to checkout" className="grid h-11 w-11 place-items-center rounded-full bg-white">
          <Icon name="back" size={22} />
        </button>
        <h1 className="text-[22px] font-extrabold tracking-[-0.03em]">Choose how to pay</h1>
      </header>
      <div className="flex-1 space-y-3 overflow-y-auto px-4 pt-2 pb-[calc(32px+env(safe-area-inset-bottom))]">
        {!online && (
          <p className="px-1 text-[13px] font-medium text-ink-3">
            {cod ? "Online payment is not available right now. You can pay cash on delivery." : "Payments are not available right now. Please try again later."}
          </p>
        )}
        {upiRows.length > 0 && (
          <Group title={device === "desktop" && upi[0] === "upi_qr" ? "Pay with UPI" : "Pay with UPI app"}>
            {installed.checking ? <p className="py-4 text-[13.5px] text-ink-4">Looking for UPI apps on this phone…</p> : divided(upiRows)}
          </Group>
        )}
        {cod && (
          <Group title="Pay on Delivery">
            {row("cod", <Logo src="/payment/cash-stack.png" contain />, "Cash on Delivery", "Pay the rider in cash or UPI at your door.")}
          </Group>
        )}
        {online && <Group title="Credit & Debit Cards">{row("card", <CardGlyph />, "Credit or debit card", "Visa, Mastercard, RuPay and more")}</Group>}
        {online && (
          <Group title="More Payment Options">
            {divided([row("netbanking", <BankGlyph />, "Netbanking", "Choose from available banks"), row("wallet", <WalletGlyph />, "Wallets", "MobiKwik and other wallets")])}
          </Group>
        )}
        <p className="px-1 pt-1 text-center text-[12px] text-ink-4">Online payments are processed securely by Razorpay.</p>
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-[20px] bg-white px-4 pt-5 pb-1">
      <h2 className="mb-1 text-[17px] font-bold">{title}</h2>
      {children}
    </section>
  );
}

const divided = (rows: ReactNode[]) => rows.map((r, i) => <div key={i} className={i ? "border-t border-[#ECEEF1]" : ""}>{r}</div>);

function Tick({ on }: { on: boolean }) {
  return on ? (
    <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full bg-action">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
    </span>
  ) : (
    <span className="h-[26px] w-[26px] shrink-0 rounded-full border-2 border-[#D5D9E0]" />
  );
}

function Logo({ src, contain }: { src: string; contain?: boolean }) {
  return <Image src={src} alt="" width={contain ? 46 : 30} height={contain ? 46 : 30} className={contain ? "object-contain" : "rounded"} />;
}

const glyph = (d: string) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
const CardGlyph = () => glyph("M3 7a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V7zM3 10h18M7 15h3");
const BankGlyph = () => glyph("M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18");
const WalletGlyph = () => glyph("M4 7h14a2 2 0 012 2v8a2 2 0 01-2 2H6a2 2 0 01-2-2V7zm0 0l11-3v3M16 13h.01");
const UpiGlyph = () => glyph("M7 4l-3 16M13 4l-3 16M16 7l4 5-4 5");
const QrGlyph = () => glyph("M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18h2M18 18h2v2");
