'use client';
import { useMemo, useSyncExternalStore } from 'react';

export interface Pin {
  lat: number;
  lng: number;
}
const PIN_KEY = 'gloceries_user_coords';
const CHANGED = 'gloceries:location-changed';

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener('storage', onChange);
  };
}
function readRaw() {
  try {
    return localStorage.getItem(PIN_KEY) ?? '';
  } catch {
    return '';
  }
}
function parse(raw: string): Pin | null {
  try {
    const pin = JSON.parse(raw);
    return pin && Number.isFinite(pin.lat) && Number.isFinite(pin.lng) ? pin : null;
  } catch {
    return null;
  }
}

/** The delivery pin chosen in the location popup. `ready` is false until the browser has read it. */
export function useDeliveryPin() {
  const raw = useSyncExternalStore<string | null>(subscribe, readRaw, () => null);
  const pin = useMemo(() => (raw ? parse(raw) : null), [raw]);
  return { pin, ready: raw !== null };
}
