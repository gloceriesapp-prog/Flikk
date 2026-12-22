// Root-level order alert, mounted once in App.tsx over whichever screen the
// rider is on. The store sets popupOfferId when the offers poll — or a
// dispatch push — brings a new offer while the app is open, or when the rider
// taps an offer in Home's "Pickups near you". A multi-store trip shows every
// store in pickup order (pickupOrder.ts). Accept is the atomic
// first-come-first-served accept: one rider wins, the rest see "Someone else
// got there first". Closing only hides the sheet; the offer stays listed on
// Home while it is open.

import { useState } from 'react';
import type { AcceptDispatchOfferResult, DispatchOffer } from '../../api/dispatch';
import { navigationRef } from '../../navigation/navigationRef';
import { useRiderOrdersStore } from '../../store/useRiderOrdersStore';
import { OrderAlertSheet } from './OrderAlertSheet';
import { orderPickupStops, tripStops } from './pickupOrder';
import { PREVIEW_ORDER_ALERT, acceptPreviewOffer, samplePreviewTrip } from './previewOffer';

export function OrderAlert() {
  const popupOfferId = useRiderOrdersStore((s) => s.popupOfferId);
  const nearbyOffers = useRiderOrdersStore((s) => s.nearbyOffers);
  const acceptOffer = useRiderOrdersStore((s) => s.acceptOffer);
  const close = useRiderOrdersStore((s) => s.closeOfferPopup);
  const listed = nearbyOffers.find((o) => o.orderId === popupOfferId) ?? null;
  // Keep the offer after a lost race removes it from the list, so the sheet
  // can still say "Someone else got there first" (popupOfferId still points
  // at it).
  const [kept, setKept] = useState<DispatchOffer | null>(null);
  if (listed && listed !== kept) setKept(listed);
  const offer = listed ?? (kept?.orderId === popupOfferId ? kept : null);

  // A won accept goes straight into the trip screen (Porter-style: no stop
  // back at Home). The order lands in activeOrders with the next sync; the
  // trip screen waits for it.
  const acceptAndStart = async (id: string, accept: (id: string) => Promise<AcceptDispatchOfferResult>) => {
    const result = await accept(id);
    if (result.ok && navigationRef.isReady()) navigationRef.navigate('Trip', { orderId: id });
    return result;
  };

  // Dev-only sample trip (previewOffer.ts), shown on launch until closed.
  const [preview, setPreview] = useState<DispatchOffer[] | null>(() => (PREVIEW_ORDER_ALERT ? samplePreviewTrip() : null));

  if (preview) {
    const stops = orderPickupStops(preview);
    return (
      <OrderAlertSheet
        key="preview"
        offer={stops[0]!}
        stops={stops}
        onAccept={(id) => acceptAndStart(id, acceptPreviewOffer)}
        onClose={() => setPreview(null)}
      />
    );
  }
  if (!offer) return null;
  return (
    <OrderAlertSheet
      key={offer.orderId}
      offer={offer}
      stops={tripStops(offer, nearbyOffers)}
      onAccept={(id) => acceptAndStart(id, acceptOffer)}
      onClose={close}
    />
  );
}
