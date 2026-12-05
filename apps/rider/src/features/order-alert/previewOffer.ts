// Dev-only demo of the whole delivery flow with a dummy order, so the UI can
// be walked end to end without a real dispatch: the order alert shows a
// two-store sample trip; sliding to accept puts matching local 'demo-…'
// orders in hand, and the trip screen (pickup → drop → delivered) then runs on-device only
// (useRiderOrdersStore skips the API for local ids and never persists them).
// On only in a dev build started with EXPO_PUBLIC_PREVIEW_ORDER_ALERT=1;
// release builds strip it (__DEV__).

import type { AcceptDispatchOfferResult, DispatchOffer } from '../../api/dispatch';
import type { RiderOrder } from '../../data/mockOrders';
import { useRiderOrdersStore } from '../../store/useRiderOrdersStore';

export const PREVIEW_ORDER_ALERT = __DEV__ && process.env.EXPO_PUBLIC_PREVIEW_ORDER_ALERT === '1';

const DEMO_TRIP = 'demo-trip';
// Cash on delivery, so the drop screen's collect-cash step shows. On a trip
// every leg carries the whole trip's cash (collected once).
const DEMO_CASH = 356;
const DEMO_PAY = 26;
const DEMO_TIP = 10;
const DROP = { latitude: 13.232, longitude: 74.744 };

interface DemoStop {
  orderId: string;
  orderNumber: string;
  storeName: string;
  storeAddress: string;
  pickupKm: number;
  storeCoords: { latitude: number; longitude: number };
  items: RiderOrder['items'];
}

// Listed farthest-first on purpose — the alert must reorder them.
const STOPS: DemoStop[] = [
  {
    orderId: 'demo-2',
    orderNumber: 'GLO-2412-0469',
    storeName: 'Shetty Medicals',
    storeAddress: 'Opp. Govt Hospital, Market Road, Kaup, Udupi 574106',
    pickupKm: 2.1,
    storeCoords: { latitude: 13.2268, longitude: 74.7475 },
    items: [
      { name: 'All Out Anti Dengue Coil', quantity: 2, unit: '1 pc', imageUrl: 'https://images.gloceries.com/products/f5f36473-e31f-44fe-b201-d238cd7fcd33.webp' },
      { name: 'Clinic Plus Egg Protein Shampoo', quantity: 1, unit: '50 g', imageUrl: 'https://images.gloceries.com/products/8cafbaf9-ec15-43ba-8dee-58f4f06ae3e9.webp' },
    ],
  },
  {
    orderId: 'demo-1',
    orderNumber: 'GLO-2412-0468',
    storeName: 'Sample Kirana, Kaup',
    storeAddress: 'Near Bus Stand, Main Road, Kaup, Udupi 574106',
    pickupKm: 1.2,
    storeCoords: { latitude: 13.2196, longitude: 74.7498 },
    items: [
      { name: 'Amul Tru Milk Nutrition Chocolate', quantity: 2, unit: '180 ml', imageUrl: 'https://images.gloceries.com/products/653303c3-b14e-4fde-8c01-418795bf3a1c.webp' },
      { name: 'Britannia Bourbon Creme Biscuit', quantity: 3, unit: '50 g', imageUrl: 'https://images.gloceries.com/products/a4ea4e73-3de1-4544-b673-29ade9fb7703.webp' },
      { name: 'Cadbury Dairy Milk Silk Hazelnut', quantity: 1, unit: '50 g', imageUrl: 'https://images.gloceries.com/products/6c7f0af2-6c29-4f83-87e1-2932af6c6373.webp' },
      { name: 'Cothas Badam Milkshake', quantity: 2, unit: '250 ml', imageUrl: 'https://images.gloceries.com/products/f472140e-ecbc-45b5-9a22-a015562cd8da.webp' },
    ],
  },
];

const itemCount = (items: RiderOrder['items']) => items.reduce((n, i) => n + i.quantity, 0);

export function samplePreviewTrip(): DispatchOffer[] {
  // Long window so the sheet stays up while it's being looked at.
  const expiresAt = Date.now() + 300_000;
  return STOPS.map((s) => ({
    orderId: s.orderId,
    orderNumber: s.orderNumber,
    storeName: s.storeName,
    storeAddress: s.storeAddress,
    tripId: DEMO_TRIP,
    payout: 0,
    tip: 0,
    pickupKm: s.pickupKm,
    storeToDropKm: 2.4,
    totalKm: s.pickupKm + 2.4,
    dropLabel: 'Kaup Beach Road',
    itemCount: itemCount(s.items),
    storeCoords: s.storeCoords,
    dropCoords: DROP,
    expiresAt,
    windowSeconds: 300,
    paymentMethod: 'cod',
    cashToCollect: DEMO_CASH,
    cashLimitBlocked: false,
    packing: false,
    readyAt: null,
  }));
}

function demoOrder(s: DemoStop): RiderOrder {
  return {
    id: s.orderId,
    orderNumber: s.orderNumber,
    storeName: s.storeName,
    storeAddress: s.storeAddress,
    storeCoords: s.storeCoords,
    customerName: 'Asha Shetty (demo)',
    customerAddress: '14, Kaup Beach Road, Kaup, Udupi 574106',
    landmark: 'Next to the lighthouse gate',
    deliveryNote: 'Demo order — any 4-digit code completes it',
    customerCoords: DROP,
    customerPhone: '',
    itemCount: itemCount(s.items),
    items: s.items,
    // What the pay rule gives this trip: ₹23 + ₹1 per full road km, capped
    // at ₹26 (4.8 km → ₹26), plus the customer's tip. Same on every leg.
    payout: DEMO_PAY,
    baseFare: DEMO_PAY,
    extraStopFare: 0,
    surge: 0,
    tip: DEMO_TIP,
    distanceKm: s.pickupKm + 2.4,
    status: 'assigned',
    placedAt: new Date().toISOString(),
    tripId: DEMO_TRIP,
    paymentMethod: 'cod',
    cashToCollect: DEMO_CASH,
  };
}

// "Accept" for the demo: put the trip in hand as local orders (no API).
export async function acceptPreviewOffer(): Promise<AcceptDispatchOfferResult> {
  const orders = STOPS.map(demoOrder);
  const ids = new Set(orders.map((o) => o.id));
  useRiderOrdersStore.setState((s) => ({ activeOrders: [...s.activeOrders.filter((o) => !ids.has(o.id)), ...orders] }));
  return { ok: true };
}
