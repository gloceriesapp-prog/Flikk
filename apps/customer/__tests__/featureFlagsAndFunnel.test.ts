import { failureReason, putBack, takeBatch, track } from '../src/analytics/events';
import { DEFAULT_FLAGS, fetchAppConfig, mapFlags } from '../src/api/appConfig';
import { useCartStore } from '../src/store/useCartStore';

const mockRequest = jest.fn();
jest.mock('../src/api/client', () => ({ apiRequest: (...args: unknown[]) => mockRequest(...args) }));
const PRODUCT = '11111111-1111-4111-8111-111111111111';
const drain = () => { const all = []; for (let batch = takeBatch(); batch.length; batch = takeBatch()) all.push(...batch); return all; };
beforeEach(() => { drain(); mockRequest.mockReset(); });

describe('feature flags', () => {
  it('stay on unless the server says an explicit false', async () => {
    for (const value of [undefined, null, 'x', {}, { checkout: null }, { checkout: 'false' }]) expect(mapFlags(value)).toEqual(DEFAULT_FLAGS);
    expect(mapFlags({ checkout: false, unknown: false })).toEqual({ ...DEFAULT_FLAGS, checkout: false });
    mockRequest.mockResolvedValue({}); // an older backend
    expect((await fetchAppConfig()).flags).toEqual(DEFAULT_FLAGS);
  });
});

describe('funnel events', () => {
  it('records what really went into the cart', () => {
    const add = (extra = {}, amount?: number) => useCartStore.getState().addItem({ id: 'line', productId: PRODUCT, name: 'Rice', weight: '1 kg', price: 40, storeId: 'shop', ...extra }, undefined, amount);
    add({}, 3);
    add({ isAvailable: false }); // refused, so no event
    expect(drain().map(({ name, props }) => ({ name, props }))).toEqual([{ name: 'add_to_cart', props: { product_id: PRODUCT, quantity: 3 } }]);
  });
  it('sends an error code, never a message', () => {
    expect(failureReason({ code: 'CHECKOUT_PAUSED', message: 'Call 9876543210' })).toBe('checkout_paused');
    expect(failureReason(new Error('Call 9876543210'))).toBe('not_confirmed');
    track('payment_failed', { method: 'online', reason: '9876543210' });
    expect(drain()[0]!.props).toEqual({ method: 'online' });
  });
  it('keeps order after an offline batch and never grows without limit', () => {
    track('app_open');
    const batch = takeBatch();
    track('reorder', { items: 2 });
    putBack(batch);
    expect(drain().map((event) => event.name)).toEqual(['app_open', 'reorder']);
    for (let i = 0; i < 500; i++) track('app_open');
    expect(drain()).toHaveLength(200);
  });
});
