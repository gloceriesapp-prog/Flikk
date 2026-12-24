// Delivery pin shared by server (cookie) and client (sheet). Every catalogue
// request is scoped to it, exactly like the customer app's location store.

export interface Pin {
  label: string;
  lat: number;
  lng: number;
}

export const PIN_COOKIE = "gl_pin";

// Locality centres in the launch zone, checked serviceable against
// /stores/serviceability on 2026-12-22. "Use my location" is more precise.
export const AREAS: Pin[] = [
  { label: "Udupi", lat: 13.3409, lng: 74.7421 },
  { label: "Manipal", lat: 13.3525, lng: 74.7928 },
  { label: "Kaup", lat: 13.2236, lng: 74.7488 },
  { label: "Katapady", lat: 13.277, lng: 74.748 },
  { label: "Udyavara", lat: 13.306, lng: 74.734 },
];

export function parsePin(raw: string | undefined | null): Pin | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(decodeURIComponent(raw)) as Partial<Pin>;
    const lat = Number(value.lat);
    const lng = Number(value.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    const label = typeof value.label === "string" && value.label.trim() ? value.label.trim().slice(0, 60) : "Your location";
    return { label, lat, lng };
  } catch {
    return null;
  }
}
