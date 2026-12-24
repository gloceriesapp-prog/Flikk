// How a website shopper can pay, mirroring the app's "Choose how to pay".
// Pure rules only: amounts and "paid" always come from the backend.

export type Device = "android" | "ios" | "desktop";

export interface UpiApp {
  id: string;
  name: string;
  logo: string;
  androidPackage: string;
}

// Same four the app offers (popularUpiApps.ts), same Android packages.
export const UPI_APPS: UpiApp[] = [
  { id: "gpay", name: "Google Pay", logo: "/payment/gpay.jpg", androidPackage: "com.google.android.apps.nbu.paisa.user" },
  { id: "phonepe", name: "PhonePe", logo: "/payment/phonepe.jpg", androidPackage: "com.phonepe.app" },
  { id: "paytm", name: "Paytm", logo: "/payment/paytm.jpg", androidPackage: "net.one97.paytm" },
  { id: "amazonpay", name: "Amazon Pay", logo: "/payment/amazonpay.jpg", androidPackage: "in.amazon.mShop.android.shopping" },
];

// cod: pay the rider. upi_app:<id> / upi_any: backend UPI link opened in an
// Android UPI app. upi_qr: same link as a QR (computer). upi / card /
// netbanking / wallet: Razorpay's secure window limited to that method.
export type PayMethod = "cod" | "upi_qr" | "upi_any" | `upi_app:${string}` | "upi" | "card" | "netbanking" | "wallet";

export interface Availability {
  online: boolean;
  cod: boolean;
  upi_intent?: boolean;
}

export function detectDevice(userAgent: string): Device {
  if (/android/i.test(userAgent)) return "android";
  if (/iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && /mobile/i.test(userAgent))) return "ios";
  return "desktop";
}

// Which UPI flow fits this device. The backend's direct UPI link exists only
// when it says so (live keys); otherwise UPI goes through Razorpay's window.
// iPhone: the link can't target an app without rewriting its scheme, which
// the payment contract forbids (backend/PAYMENTS.md), so Razorpay handles it.
// Android: a website can't list installed apps, so specific app rows are
// only the ones known to be on this phone (detected or paid with before);
// "upi_any" opens Android's own list of exactly the installed UPI apps.
export function upiMethods(device: Device, availability: Availability, installedApps: string[] = []): PayMethod[] {
  if (!availability.online) return [];
  if (!availability.upi_intent || device === "ios") return ["upi"];
  if (device === "desktop") return ["upi_qr"];
  const known = UPI_APPS.filter((app) => installedApps.includes(app.id)).map((app) => `upi_app:${app.id}` as PayMethod);
  return [...known, "upi_any"];
}

export const usesUpiLink = (method: PayMethod) => method === "upi_qr" || method === "upi_any" || method.startsWith("upi_app:");
export const paymentMethodFor = (method: PayMethod): "cod" | "online" => (method === "cod" ? "cod" : "online");

export function methodLabel(method: PayMethod): string {
  if (method === "cod") return "Cash on Delivery";
  if (method === "upi_qr") return "UPI QR";
  if (method === "upi_any") return "UPI app";
  if (method === "upi") return "UPI";
  if (method === "card") return "Card";
  if (method === "netbanking") return "Netbanking";
  if (method === "wallet") return "Wallet";
  const app = UPI_APPS.find((a) => method === `upi_app:${a.id}`);
  return app ? `${app.name} UPI` : "UPI";
}

// Razorpay Checkout shows only the chosen method (same blocks as the app's
// razorpayOptions.ts), so "Card" never lands on a page of other options.
export function razorpayDisplay(method: PayMethod): Record<string, unknown> | undefined {
  const only: Record<string, { name: string; instruments: Record<string, unknown>[] }> = {
    upi: { name: "Pay with UPI", instruments: [{ method: "upi" }] },
    card: { name: "Credit or debit card", instruments: [{ method: "card" }] },
    netbanking: { name: "Netbanking", instruments: [{ method: "netbanking" }] },
    wallet: { name: "Wallets", instruments: [{ method: "wallet" }] },
  };
  const block = only[method];
  return block && { display: { blocks: { chosen: block }, sequence: ["block.chosen"], preferences: { show_default_blocks: false } } };
}

// The backend's UPI link must be a plain upi://pay request for exactly this
// amount in INR (same checks as the app's validateUpiIntent).
export function isValidUpiLink(link: string, amountPaise: number): boolean {
  if (typeof link !== "string" || link.length > 8192 || /[\s\x00-\x1f\x7f]/.test(link)) return false;
  let uri: URL;
  try {
    uri = new URL(link);
  } catch {
    return false;
  }
  const amounts = uri.searchParams.getAll("am");
  return (
    uri.protocol === "upi:" && uri.hostname === "pay" && !uri.username && !uri.password && !uri.port && !uri.hash &&
    (uri.pathname === "" || uri.pathname === "/") &&
    amounts.length === 1 && /^\d+(\.\d{1,2})?$/.test(amounts[0]) && Math.round(Number(amounts[0]) * 100) === amountPaise &&
    uri.searchParams.getAll("cu").length === 1 && uri.searchParams.get("cu") === "INR" &&
    uri.searchParams.getAll("pa").length === 1 && !!uri.searchParams.get("pa")?.trim() &&
    uri.searchParams.getAll("tr").length === 1 && !!uri.searchParams.get("tr")?.trim()
  );
}

// Android Chrome: open the same upi:// request in one app (like the app's
// launchPaymentIntent(uri, package)); "any app" uses the system chooser.
export function upiLaunchUrl(link: string, method: PayMethod): string {
  const app = UPI_APPS.find((a) => method === `upi_app:${a.id}`);
  if (!app) return link;
  return `intent://${link.slice("upi://".length)}#Intent;scheme=upi;package=${app.androidPackage};end`;
}
