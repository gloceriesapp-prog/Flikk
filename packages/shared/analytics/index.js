// The customer funnel events: the only names and props that may be sent or
// stored. The app (apps/customer/src/analytics) sends them, the backend
// (backend/src/routes/customerEvents.ts) checks them again with cleanProps.
//
// No personal data. A prop is an id from our catalogue, a small count or a
// short lowercase word; there is no way to send a name, phone number, address,
// order id or typed text. Adding a name also needs a migration, because
// customer_events.name has a CHECK list.
//
// Each prop has a type: 'uuid' | 'count' | 'word'.
export const EVENTS = {
  // The app came to the front.
  app_open: {},
  // The customer chose where to deliver. source: device | manual
  location_set: { source: 'word' },
  // The product page opened.
  product_view: { product_id: 'uuid' },
  // Something went into the cart.
  add_to_cart: { product_id: 'uuid', quantity: 'count' },
  // "Place order" was tapped with a cart, an address and a payment method.
  checkout_start: { method: 'word', items: 'count' },
  // The order is confirmed. method: online = paid; cod = placed, cash still to
  // be collected.
  payment_success: { method: 'word' },
  // The order was not confirmed. reason: cancelled, declined, not_confirmed or
  // the API's error code in lower case.
  payment_failed: { method: 'word', reason: 'word' },
  // Written by the database when an order is delivered, never by the app.
  order_delivered: { method: 'word' },
  // "Reorder items" on a delivered order put its items back in the cart.
  reorder: { items: 'count' },
};
export const EVENT_NAMES = Object.keys(EVENTS);
// A client may send everything except what the server records itself.
export const CLIENT_EVENT_NAMES = EVENT_NAMES.filter((name) => name !== 'order_delivered');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID = {
  uuid: (value) => typeof value === 'string' && UUID.test(value),
  count: (value) => Number.isInteger(value) && value >= 0 && value <= 999,
  // No digits, spaces or @, so a phone number or an email can't pass.
  word: (value) => typeof value === 'string' && /^[a-z][a-z_]{0,39}$/.test(value),
};

/** Keeps only the declared props that have a valid value. */
export function cleanProps(name, props) {
  const allowed = Object.hasOwn(EVENTS, name) ? EVENTS[name] : {};
  const out = {};
  for (const [key, type] of Object.entries(allowed)) {
    if (VALID[type](props?.[key])) out[key] = props[key];
  }
  return out;
}
