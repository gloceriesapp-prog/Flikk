import { refundUpdateLabel } from '../src/features/customer-care/refundPresentation';
import { liveFinished, needsOrderDetails } from '../src/screens/track-order/state/liveTracking';
import type { ApiOrder } from '../src/api/orders';
import type { OrderLive } from '../src/api/tracking';
test('reloads purchased lines and bill when packing revision advances without rider changes', () => {
 const details = { id: 'local-order', live_revision: 1, packing_revision: 0, rider_id: null } as ApiOrder;
 const live = { id: 'local-order', live_revision: 2, packing_revision: 1, rider_id: null } as OrderLive;
 expect(needsOrderDetails(details, live)).toBe(true);
 expect(needsOrderDetails({ ...details, packing_revision: 1 }, live)).toBe(false);
});
test('continues refund updates after goods have been delivered', () => {
 expect(liveFinished({ status: 'delivered', refund_status: 'none', item_refund_pending: true })).toBe(false);
 expect(liveFinished({ status: 'delivered', refund_status: 'none', item_refund_pending: false })).toBe(true);
});

test('explains that an unsent item refund is covered by the full order refund', () => {
 expect(refundUpdateLabel('superseded')).toBe('Included in full order refund');
 expect(refundUpdateLabel('future-internal-state')).toBe('Refund update');
});
