'use client';
import { useState } from 'react';
import LocationModal from '@/components/location/LocationModal';
import { Notice } from '../common/Notice';
import type { Pin } from './useDeliveryPin';

export function LocationRequired({ onSelect }: { onSelect: (label: string, coords: Pin) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Notice title="Where should we deliver?" text="Choose a location to see what nearby shops have.">
        <button type="button" className="web-primary" onClick={() => setOpen(true)}>
          Choose location
        </button>
      </Notice>
      <LocationModal
        isOpen={open}
        onClose={() => setOpen(false)}
        currentLocation=""
        isFirstVisit
        onSelectLocation={(label, coords) => {
          if (!coords) return;
          onSelect(label, coords);
          setOpen(false);
        }}
      />
    </>
  );
}
