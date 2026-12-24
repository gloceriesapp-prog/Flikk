"use client";

import { PIN_COOKIE, type Pin } from "@/lib/pin";

// Pin lives in a cookie so server components can scope catalogue requests.
export function savePin(pin: Pin) {
  const value = encodeURIComponent(JSON.stringify(pin));
  document.cookie = `${PIN_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`;
}
