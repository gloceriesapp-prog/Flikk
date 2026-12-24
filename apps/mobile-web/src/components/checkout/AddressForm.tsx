"use client";

import { useState } from "react";
import type { Address } from "@/lib/api";
import { account } from "@/lib/accountClient";
import type { Pin } from "@/lib/pin";

const LABELS = ["Home", "Work", "Other"] as const;

// New or edited delivery address. Coordinates come from the device when
// allowed (exact door), otherwise from the delivery area chosen on Home; an
// edited address keeps its saved point unless "Use current location" is tapped.
export function AddressForm({ name, pin, first, initial, onSaved, onCancel }: {
  name: string;
  pin: Pin | null;
  first: boolean;
  initial?: Address;
  onSaved: (address: Address) => void;
  onCancel?: () => void;
}) {
  const [form, setForm] = useState({
    recipient_name: initial?.recipient_name ?? name,
    line1: initial?.line1 ?? "",
    landmark: initial?.landmark ?? "",
    label: initial?.label ?? "Home",
  });
  const saved = initial?.latitude != null && initial.longitude != null ? { lat: initial.latitude, lng: initial.longitude, exact: true } : null;
  const [coords, setCoords] = useState(saved ?? (pin ? { lat: pin.lat, lng: pin.lng, exact: false } : null));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = form.recipient_name.trim().length > 1 && form.line1.trim().length > 4 && coords;

  const locate = () => {
    if (!window.isSecureContext || !navigator.geolocation) return setError("Exact location needs a secure (https) page. Your area will be used.");
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => setCoords({ lat: c.latitude, lng: c.longitude, exact: true }),
      () => setError("Couldn't get your location. Your area will be used."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const save = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const fields = {
        label: form.label,
        line1: form.line1.trim(),
        landmark: form.landmark.trim() || undefined,
        recipient_name: form.recipient_name.trim(),
        latitude: coords.lat,
        longitude: coords.lng,
      };
      const result = initial
        ? await account<Address>(`addresses/${initial.id}`, {
            ...fields,
            map_address: initial.map_address ?? undefined,
            recipient_phone: initial.recipient_phone ?? undefined,
            delivery_instructions: initial.delivery_instructions ?? undefined,
          }, "PATCH")
        : await account<Address>("addresses", { ...fields, map_address: pin?.label, make_default: first });
      onSaved(result);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const field = "mt-1.5 h-12 w-full rounded-xl border border-line px-3.5 text-[15px] outline-none focus:border-action";
  return (
    <div className="space-y-3">
      <label className="block text-[13px] font-semibold text-ink-3">
        Name
        <input className={field} value={form.recipient_name} onChange={(e) => setForm({ ...form, recipient_name: e.target.value })} autoComplete="name" />
      </label>
      <label className="block text-[13px] font-semibold text-ink-3">
        House / flat, street
        <input className={field} value={form.line1} onChange={(e) => setForm({ ...form, line1: e.target.value })} autoComplete="address-line1" placeholder="e.g. 12, Shanthi Nilaya, Temple Road" />
      </label>
      <label className="block text-[13px] font-semibold text-ink-3">
        Landmark (optional)
        <input className={field} value={form.landmark} onChange={(e) => setForm({ ...form, landmark: e.target.value })} placeholder="Near bus stand" />
      </label>
      <div className="flex gap-2">
        {LABELS.map((label) => (
          <button
            key={label}
            type="button"
            onClick={() => setForm({ ...form, label })}
            className={`h-9 rounded-full border px-4 text-[13px] font-semibold ${form.label === label ? "border-action bg-action-soft text-action" : "border-line text-ink-3"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between rounded-xl bg-mist px-3.5 py-2.5 text-[13px]">
        <span className="text-ink-3">{coords ? (coords.exact ? (initial && coords === saved ? "📍 Saved location" : "📍 Exact location set") : `📍 Area: ${pin?.label}`) : "Set your delivery area on Home first"}</span>
        <button type="button" onClick={locate} className="font-bold text-action">Use current location</button>
      </div>
      {error && <p role="alert" className="text-[13px] font-semibold text-danger">{error}</p>}
      <div className="flex gap-2 pt-1">
        {onCancel && (
          <button type="button" onClick={onCancel} className="h-12 flex-1 rounded-xl border border-line text-[15px] font-bold">Cancel</button>
        )}
        <button type="button" disabled={!valid || busy} onClick={save} className="press h-12 flex-[2] rounded-xl bg-action text-[15px] font-bold text-white disabled:bg-ink/15 disabled:text-ink-4">
          {busy ? "Saving…" : "Save address"}
        </button>
      </div>
    </div>
  );
}
