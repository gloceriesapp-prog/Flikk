'use client';
import { useCallback, useMemo, useSyncExternalStore } from 'react';

export interface Pin {
  lat: number;
  lng: number;
}
const PIN_KEY = 'gloceries_user_coords';
const LABEL_KEY = 'gloceries_user_location';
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

/** The delivery pin chosen in the header. `ready` is false until the browser has read it. */
export function useDeliveryPin() {
  const raw = useSyncExternalStore<string | null>(subscribe, readRaw, () => null);
  const pin = useMemo(() => (raw ? parse(raw) : null), [raw]);
  const save = useCallback((label: string, coords: Pin) => {
    localStorage.setItem(LABEL_KEY, label);
    localStorage.setItem(PIN_KEY, JSON.stringify(coords));
    window.dispatchEvent(new Event(CHANGED));
  }, []);
  return { pin, ready: raw !== null, save };
}
