'use client';
import { Notice } from '../common/Notice';

/** Shown until there is a delivery pin. Opens the header's location popup. */
export function LocationRequired() {
  return (
    <Notice title="Where should we deliver?" text="Choose a location to see what nearby shops have.">
      <button
        type="button"
        className="web-primary"
        onClick={() => window.dispatchEvent(new Event('gloceries:open-location'))}
      >
        Choose location
      </button>
    </Notice>
  );
}
