import { QUOTE_FRESH_MS, quoteBlocksCheckout, quoteIsRepricing } from '../src/screens/cart/quote/quoteGate';

const now = 1_000_000;
const ready = { isPlaceholderData: false, isError: false, isFetching: false, dataUpdatedAt: now - 5_000 };

describe('quoteBlocksCheckout', () => {
  it('lets the customer pay with a current quote for this cart', () => {
    expect(quoteBlocksCheckout(ready, now)).toBe(false);
  });
  it('keeps Pay usable during a routine refresh of a recent quote', () => {
    expect(quoteBlocksCheckout({ ...ready, isFetching: true }, now)).toBe(false);
  });
  it('waits when the bill shown is for older cart inputs', () => {
    expect(quoteBlocksCheckout({ ...ready, isFetching: true, isPlaceholderData: true }, now)).toBe(true);
  });
  it('waits when the quote failed', () => {
    expect(quoteBlocksCheckout({ ...ready, isError: true }, now)).toBe(true);
  });
  it('waits for the refresh when the quote is more than a minute old', () => {
    expect(quoteBlocksCheckout({ ...ready, isFetching: true, dataUpdatedAt: now - QUOTE_FRESH_MS - 1 }, now)).toBe(true);
    expect(quoteBlocksCheckout({ ...ready, isFetching: false, dataUpdatedAt: now - QUOTE_FRESH_MS - 1 }, now)).toBe(false);
  });
});

describe('quoteIsRepricing', () => {
  it('shows the refreshing note only when inputs changed', () => {
    expect(quoteIsRepricing({ isPlaceholderData: false }, { isPlaceholderData: false })).toBe(false);
    expect(quoteIsRepricing({ isPlaceholderData: true }, { isPlaceholderData: false })).toBe(true);
    expect(quoteIsRepricing({ isPlaceholderData: false }, { isPlaceholderData: true })).toBe(true);
  });
});
