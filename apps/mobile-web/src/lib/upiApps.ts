"use client";

import { useEffect, useState } from "react";
import { UPI_APPS } from "./paymentMethods";

// UPI apps known to be on this phone. Browsers don't expose installed apps,
// so: (1) Google Pay is detected through the Payment Request API (Chrome on
// Android, https only); (2) any app a payment succeeded with here is
// remembered. Everything else is reached through Android's own UPI chooser.
const KEY = "gloceries.upi.apps";

const remembered = (): string[] => {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    return Array.isArray(ids) ? ids.filter((id): id is string => UPI_APPS.some((app) => app.id === id)) : [];
  } catch {
    return [];
  }
};

export function rememberUpiApp(id: string) {
  if (!UPI_APPS.some((app) => app.id === id)) return;
  localStorage.setItem(KEY, JSON.stringify([id, ...remembered().filter((x) => x !== id)]));
}

async function hasGooglePay(): Promise<boolean> {
  if (!window.isSecureContext || typeof PaymentRequest === "undefined") return false;
  try {
    // Detection only: never shown or paid. Google Pay registers this method.
    const request = new PaymentRequest(
      [{ supportedMethods: "https://tez.google.com/pay", data: { pa: "check@upi", pn: "Gloceries", tr: "detect", url: location.origin, mc: "5411", tn: "detect" } }],
      { total: { label: "detect", amount: { currency: "INR", value: "1.00" } } },
    );
    return await Promise.race([request.canMakePayment(), new Promise<boolean>((r) => setTimeout(() => r(false), 1500))]);
  } catch {
    return false;
  }
}

export function useInstalledUpiApps(enabled: boolean): { apps: string[]; checking: boolean } {
  const [state, setState] = useState<{ apps: string[]; checking: boolean }>({ apps: [], checking: enabled });
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    void hasGooglePay().then((gpay) => {
      if (!live) return;
      const apps = remembered();
      setState({ apps: gpay && !apps.includes("gpay") ? [...apps, "gpay"] : apps, checking: false });
    });
    return () => {
      live = false;
    };
  }, [enabled]);
  return state;
}
