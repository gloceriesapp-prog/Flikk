// Razorpay Standard Web Checkout (checkout.js). It renders UPI apps, cards and
// netbanking itself; we only pass the server-created order. Its success
// callback is evidence for /payments/verify, never proof of payment.
import { razorpayDisplay, type PayMethod } from "./paymentMethods";

export interface RazorpayOrder {
  providerOrderId: string;
  keyId: string;
  amountPaise: number;
  currency: "INR";
  expiresAt: string;
  customer?: { contact?: string; email?: string; name?: string };
}

export interface RazorpayResult {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

type Outcome = { kind: "success"; result: RazorpayResult } | { kind: "dismissed" } | { kind: "failed"; reason: string };

interface RazorpayInstance {
  open(): void;
  on(event: "payment.failed", cb: (response: { error?: { description?: string } }) => void): void;
}
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";
let loading: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = SCRIPT;
    tag.async = true;
    tag.onload = () => resolve();
    tag.onerror = () => {
      loading = null;
      reject(new Error("Couldn't load the payment window. Check your connection."));
    };
    document.head.appendChild(tag);
  });
  return loading;
}

export async function openRazorpay(order: RazorpayOrder, method: PayMethod): Promise<Outcome> {
  await loadScript();
  return new Promise((resolve) => {
    // Razorpay keeps its window open after a failed attempt so the customer
    // can retry; the outcome is final only on success or when they close it.
    let lastFailure: string | null = null;
    const checkout = new window.Razorpay!({
      key: order.keyId,
      order_id: order.providerOrderId,
      amount: order.amountPaise,
      currency: order.currency,
      name: "Gloceries",
      description: "Groceries and essentials",
      prefill: { contact: order.customer?.contact, email: order.customer?.email, name: order.customer?.name },
      ...(razorpayDisplay(method) ? { config: razorpayDisplay(method) } : {}),
      // Closes itself when the stock reservation (and so the order) expires.
      timeout: Math.max(1, Math.floor((Date.parse(order.expiresAt) - Date.now()) / 1000)),
      theme: { color: "#155DFC" },
      handler: (result: RazorpayResult) => resolve({ kind: "success", result }),
      modal: {
        confirm_close: true,
        ondismiss: () => resolve(lastFailure ? { kind: "failed", reason: lastFailure } : { kind: "dismissed" }),
      },
    });
    checkout.on("payment.failed", (response) => {
      lastFailure = response.error?.description ?? "Payment failed.";
    });
    checkout.open();
  });
}
