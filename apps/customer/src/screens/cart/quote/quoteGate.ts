// When a server quote should stop the customer from tapping Pay.
//
// Pay waits while the cart's price inputs (items, address, promo, tip) changed
// and the server has not answered for the new inputs yet, while the quote
// failed, or while a quote older than a minute is being refreshed (a cart
// reopened after a while). A routine refresh of a recent quote for the same
// cart does not block Pay: placing the order always fetches a fresh quote
// first, asks the customer to confirm if anything changed, and checks the
// order total against it.
export const QUOTE_FRESH_MS = 60_000;

export function quoteBlocksCheckout(query: { isPlaceholderData: boolean; isError: boolean; isFetching: boolean; dataUpdatedAt: number },
  now = Date.now()) {
  return query.isPlaceholderData || query.isError || (query.isFetching && now - query.dataUpdatedAt > QUOTE_FRESH_MS);
}

// The "refreshing" note under the bill: only when the bill on screen belongs
// to older cart inputs, not on every background refresh.
export function quoteIsRepricing(query: { isPlaceholderData: boolean }, availability: { isPlaceholderData: boolean }) {
  return query.isPlaceholderData || availability.isPlaceholderData;
}
