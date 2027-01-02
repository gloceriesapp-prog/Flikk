'use client';

import { useEffect, useRef, useState } from 'react';
import { CloseIcon, PinIcon } from '@/components/icons/iconly';

import { geocode, checkServiceability } from '@/lib/serviceability';

interface LocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectLocation: (location: string, coords?: { lat: number; lng: number }) => void;
  currentLocation?: string;
  isFirstVisit?: boolean;
}

const SUGGESTIONS = [
  'Kodialbail, Mangalore',
  'Kadri, Mangalore',
  'Bejai, Mangalore',
  'Mangaladevi, Mangalore',
  'Surathkal, Mangalore',
  'Kankanady, Mangalore',
  'Falnir, Mangalore',
  'Manipal, Udupi',
];

type Live =
  | { status: 'locating' }
  | { status: 'found'; label: string; lat: number; lng: number; accuracy: number; serviceable: boolean | null }
  | { status: 'failed'; message: string };

function currentPosition() {
  return new Promise<GeolocationPosition>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0,
    }),
  );
}

async function addressAt(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
    );
    const name = res.ok ? (await res.json()).display_name : '';
    if (name) return name;
  } catch {
    /* The pin is still usable without a street name. */
  }
  return `Current location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
}

// Never rejects: every failure becomes a message the shopper can act on.
async function findLiveLocation(): Promise<Live> {
  if (!window.isSecureContext || !('geolocation' in navigator)) {
    return { status: 'failed', message: 'Live location is not available here. Search for your area below.' };
  }
  try {
    const { coords } = await currentPosition();
    const { latitude: lat, longitude: lng, accuracy } = coords;
    const [label, coverage] = await Promise.all([addressAt(lat, lng), checkServiceability(lat, lng)]);
    return { status: 'found', label, lat, lng, accuracy, serviceable: coverage?.serviceable ?? null };
  } catch (error) {
    const blocked = (error as GeolocationPositionError).code === 1;
    return {
      status: 'failed',
      message: blocked
        ? 'Location access is blocked. Allow it from the icon beside the address bar and try again, or search your area.'
        : 'We could not find you. Try again or search your area.',
    };
  }
}

export default function LocationModal(props: LocationModalProps) {
  // Mounted only while open, so every opening starts fresh.
  return props.isOpen ? <LocationDialog {...props} /> : null;
}

function LocationDialog({
  onClose,
  onSelectLocation,
  currentLocation,
  isFirstVisit = false,
}: LocationModalProps) {
  const [locationError, setLocationError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  // Set to the resolved name when it's outside the service area — keeps the
  // modal open and expands it into the "not here yet" panel instead of closing.
  const [unavailableLoc, setUnavailableLoc] = useState<string | null>(null);

  useEffect(() => {
    panel.current?.focus();
  }, []);
  // A saved place to fall back on; the header's placeholder text is not one.
  const saved = currentLocation && currentLocation !== 'To see items in your area' ? currentLocation : '';

  const filteredSuggestions = SUGGESTIONS.filter((s) =>
    s.toLowerCase().includes(searchQuery.toLowerCase().trim()),
  );

  // Single exit point once a location has coords: check serviceability, and
  // only close on a covered area. Uncovered → persist it (badge shows "Coming
  // Soon") but keep the modal open showing the panel. No coords (geocode/GPS
  // failed) stays unresolved and asks the customer to try again.
  const finalize = async (loc: string, coords?: { lat: number; lng: number }) => {
    if (!coords) {
      setLocationError(
        'Could not locate that address. Search a more specific area or use your current location.',
      );
      setIsLocating(false);
      return;
    }
    if (coords) {
      const r = await checkServiceability(coords.lat, coords.lng);
      if (!r) {
        setLocationError('Delivery coverage could not be checked. Please try again.');
        setIsLocating(false);
        return;
      }
      if (!r.serviceable) {
        onSelectLocation(loc, coords);
        setUnavailableLoc(loc);
        setIsLocating(false);
        return;
      }
    }
    onSelectLocation(loc, coords);
    setIsLocating(false);
    onClose();
  };

  const useLiveLocation = async () => {
    setUnavailableLoc(null);
    setLocationError('');
    setIsLocating(true);
    const resolved = await findLiveLocation();
    if (resolved.status !== 'found') {
      setLocationError(resolved.status === 'failed' ? resolved.message : 'We could not detect your location.');
      setIsLocating(false);
      return;
    }
    await finalize(resolved.label, { lat: resolved.lat, lng: resolved.lng });
  };

  const handleConfirmTypedLocation = async (locationToSet?: string) => {
    const target = locationToSet || searchQuery.trim();
    if (target) {
      setUnavailableLoc(null);
      setIsLocating(true);
      setLocationError('');
      const coords = await geocode(target);
      await finalize(target, coords ?? undefined);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/40"
        onClick={() => {
          if (!isFirstVisit) onClose();
        }}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Set delivery location"
        tabIndex={-1}
        onKeyDown={(e) => e.key === 'Escape' && !isFirstVisit && onClose()}
        className="fixed inset-x-4 top-20 z-50 mx-auto max-h-[calc(100dvh-6rem)] overflow-visible outline-none w-auto max-w-[460px] lg:absolute lg:inset-x-auto lg:left-0 lg:top-[calc(100%+14px)] lg:mx-0 lg:w-[460px] bg-white rounded-lg p-5 shadow-2xl border border-slate-100 flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-slate-800 tracking-tight">
            {saved ? (
              <>Change location</>
            ) : (
              <>
                Welcome to <span className="text-[#2e9e77] font-bold">anyday.</span>
              </>
            )}
          </h2>
          {!isFirstVisit && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close location prompt"
              className="w-7 h-7 rounded-full hover:bg-slate-100 text-slate-500 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <CloseIcon className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-start gap-3">
          <PinIcon className="w-6 h-6 text-slate-800 shrink-0 mt-0.5" />
          <p className="text-[13.5px] leading-snug text-slate-600">
            Please provide your delivery location to see products at nearby store
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <button
            type="button"
            onClick={useLiveLocation}
            disabled={isLocating}
            className="h-10 px-4 rounded-md bg-[#2e9e77] hover:bg-[#248262] text-white text-[13px] font-semibold shrink-0 cursor-pointer disabled:opacity-75 transition-colors"
          >
            {isLocating ? 'Detecting…' : 'Detect my location'}
          </button>

          <div className="hidden sm:flex items-center gap-1.5 shrink-0" aria-hidden="true">
            <span className="w-2.5 h-px bg-slate-200" />
            <span className="w-6 h-6 rounded-full border border-slate-200 flex items-center justify-center text-[10px] font-semibold text-slate-400">
              OR
            </span>
            <span className="w-2.5 h-px bg-slate-200" />
          </div>

          <div className="flex-1 relative min-w-0">
            <div className="flex items-center bg-white border border-slate-300 focus-within:border-[#2e9e77] rounded-md px-3 h-10 transition-colors">
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setShowDropdown(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowDropdown(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleConfirmTypedLocation();
                }}
                placeholder="search delivery location"
                className="gl-location-input w-full bg-transparent outline-none text-[13px] font-medium text-slate-800 placeholder:text-slate-400"
              />
              {searchQuery.trim() !== '' && (
                <button
                  type="button"
                  onClick={() => handleConfirmTypedLocation()}
                  className="text-[#2e9e77] text-[12px] font-bold pl-2 shrink-0 cursor-pointer"
                >
                  Set
                </button>
              )}
            </div>

            {showDropdown && searchQuery.trim() !== '' && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-lg shadow-xl border border-slate-100 z-50 overflow-hidden py-1 max-h-[190px] overflow-y-auto scrollbar-none">
                {filteredSuggestions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setSearchQuery(item);
                      handleConfirmTypedLocation(item);
                      setShowDropdown(false);
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <PinIcon className="w-3.5 h-3.5 text-[#2e9e77]" />
                      {item}
                    </span>
                    <span className="text-[10px] text-slate-400 font-medium">Available</span>
                  </button>
                ))}
                {filteredSuggestions.length === 0 && (
                  <button
                    type="button"
                    onClick={() => handleConfirmTypedLocation(searchQuery)}
                    className="w-full text-left px-3.5 py-2 text-xs font-bold text-[#2e9e77] hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <PinIcon className="w-3.5 h-3.5" />
                    Deliver to &quot;{searchQuery}&quot;
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {locationError && (
          <p role="alert" className="text-xs font-medium text-red-600">
            {locationError}
          </p>
        )}

        {unavailableLoc && (
          <div className="flex items-start gap-3 border-t border-slate-100 pt-3">
            <PinIcon className="w-5 h-5 text-[#7CB518] shrink-0 mt-0.5" />
            <div className="text-xs text-slate-600 leading-relaxed">
              <strong className="text-slate-900 block mb-0.5">Not in your lane yet</strong>
              Gloceries hasn&apos;t reached <span className="font-semibold">{unavailableLoc}</span> yet. Pick a nearby area above.
            </div>
          </div>
        )}
      </div>
    </>
  );
}
