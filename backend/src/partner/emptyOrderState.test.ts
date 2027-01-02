import { expect, it } from 'vitest';
import { emptyOrderState, shouldAnimateOrderSearch } from '../../../apps/partner/src/screens/orders/components/emptyOrderState';

const ready = { online: true, error: null, hasLoaded: true, storeReady: true, acceptingOrders: true };
it('shows the listening state only after an open store has loaded successfully', () => {
  expect(emptyOrderState(ready).mode).toBe('waiting');
  expect(emptyOrderState({ ...ready, hasLoaded: false }).mode).toBe('loading');
  expect(emptyOrderState({ ...ready, storeReady: false }).mode).toBe('loading');
  expect(emptyOrderState({ ...ready, acceptingOrders: false }).mode).toBe('closed');
});
it('prioritizes real connectivity failures over a live-looking empty queue', () => {
  expect(emptyOrderState({ ...ready, error: 'Network failed' }).mode).toBe('error');
  expect(emptyOrderState({ ...ready, online: false, error: 'Network failed' }).mode).toBe('offline');
});
it('stops decorative motion when hidden, backgrounded, reduced motion is enabled, or not listening', () => {
  expect(shouldAnimateOrderSearch(true, true, true, false)).toBe(true);
  expect(shouldAnimateOrderSearch(false, true, true, false)).toBe(false);
  expect(shouldAnimateOrderSearch(true, false, true, false)).toBe(false);
  expect(shouldAnimateOrderSearch(true, true, false, false)).toBe(false);
  expect(shouldAnimateOrderSearch(true, true, true, true)).toBe(false);
});
