"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AREAS, type Pin } from "@/lib/pin";
import { savePin } from "@/store/pin";
import { Icon } from "@/components/layout/Icon";

// Bottom sheet for the delivery pin. Native <dialog> gives focus trapping,
// Escape-to-close and the backdrop. Saving refreshes server-rendered shelves.
export function LocationSheet({ open, current, onClose }: { open: boolean; current: Pin | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const choose = (pin: Pin) => {
    savePin(pin);
    onClose();
    router.refresh();
  };

  const locateMe = () => {
    // Browsers only offer the location prompt on HTTPS (or localhost).
    if (!window.isSecureContext || !navigator.geolocation) {
      return setError("Location needs a secure (https) connection. Pick an area below for now.");
    }
    setLocating(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        choose({ label: "Current location", lat: coords.latitude, lng: coords.longitude });
      },
      (failure) => {
        setLocating(false);
        setError(
          failure.code === failure.PERMISSION_DENIED
            ? "Location is blocked for this site. Allow it in browser site settings (Android: lock icon → Permissions; iPhone: Settings → Safari/Chrome → Location), or pick an area below."
            : "Couldn't find your location. Turn on device location or pick an area below.",
        );
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  };

  // First visit with no saved pin: show the browser's "Allow location" prompt
  // right away (only when it can actually appear). Area buttons stay as fallback.
  const asked = useRef(false);
  useEffect(() => {
    if (!open || current || asked.current || !window.isSecureContext || !navigator.geolocation) return;
    asked.current = true;
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((status) => status.state !== "denied" && locateMe())
      .catch(() => locateMe());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-time prompt per sheet mount
  }, [open, current]);

  return (
    <dialog ref={ref} className="sheet" aria-labelledby="location-title" onClose={onClose} onClick={(event) => event.target === ref.current && onClose()}>
      <div className="px-5 pt-3 pb-[calc(20px+env(safe-area-inset-bottom))]">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line" aria-hidden="true" />
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="location-title" className="text-[20px] leading-[24px] font-extrabold">
              Where should we deliver?
            </h2>
            <p className="mt-1 text-[13px] text-ink-3">We show products from stores that deliver to you.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface">
            <Icon name="close" size={16} />
          </button>
        </div>

        <button
          type="button"
          onClick={locateMe}
          disabled={locating}
          className="press mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-action text-[15px] font-bold text-white disabled:opacity-70"
        >
          <Icon name="pin" size={18} />
          {locating ? "Finding you…" : "Use my current location"}
        </button>
        {error && (
          <p role="alert" className="mt-2 text-[12px] text-danger">
            {error}
          </p>
        )}

        <p className="mt-5 mb-2 text-[12px] font-bold tracking-[0.08em] text-ink-3">OR PICK AN AREA</p>
        <ul className="grid grid-cols-2 gap-2">
          {AREAS.map((area) => {
            const selected = current?.label === area.label;
            return (
              <li key={area.label}>
                <button
                  type="button"
                  onClick={() => choose(area)}
                  aria-pressed={selected}
                  className={`press flex w-full items-center gap-2 rounded-xl border px-3 py-3 text-left text-[14px] font-semibold ${
                    selected ? "border-lime-deep bg-lime-soft" : "border-line bg-white"
                  }`}
                >
                  <Icon name="pin" size={18} className={selected ? "text-lime-deep" : "text-ink-3"} />
                  {area.label}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </dialog>
  );
}
