import {
  getOrderOutcomeCopy,
  getOrderRefundSummary,
} from '../src/screens/track-order/cancelPresentation';

describe('getOrderOutcomeCopy', () => {
  it('maps store_no_response and other raw backend codes to short readable copy', () => {
    const storeNoResponse = getOrderOutcomeCopy('store_no_response', 'cancelled');
    expect(storeNoResponse.headline).toBe('Store didn’t accept in time');
    expect(storeNoResponse.detail).not.toContain('store_no_response');

    const outOfStock = getOrderOutcomeCopy('store_out_of_stock', 'cancelled');
    expect(outOfStock.headline).toBe('Items out of stock');

    const timeout = getOrderOutcomeCopy('delivery_timeout', 'failed');
    expect(timeout.headline).toBe('Delivery timed out');
  });

  it('never leaks unknown snake_case enum strings to customers', () => {
    const unknown = getOrderOutcomeCopy('internal_dispatch_error_v2', 'cancelled');
    expect(unknown.headline).not.toContain('_');
    expect(unknown.detail).not.toContain('internal_dispatch_error_v2');
  });

  it('preserves human-readable backend messages and customer modal selections', () => {
    const paymentExpired = getOrderOutcomeCopy('Payment was not completed in time.', 'cancelled');
    expect(paymentExpired.headline).toBe('Payment incomplete');
    expect(paymentExpired.detail).toBe('Payment was not completed in time.');

    const byCustomer = getOrderOutcomeCopy('Changed my mind', 'cancelled');
    expect(byCustomer.headline).toBe('Cancelled by you');
    expect(byCustomer.detail).toBe('Reason: Changed my mind.');
  });
});

describe('getOrderRefundSummary', () => {
  it('distinguishes COD, unpaid online, queued, initiated, completed, and failed refunds', () => {
    const cod = getOrderRefundSummary({
      payment_method: 'cod',
      provider_payment_id: null,
      refund_status: 'none',
      provider_refund_id: null,
      total: 120,
    });
    expect(cod.pillLabel).toBe('No charge');
    expect(cod.canViewRefund).toBe(false);

    const unpaid = getOrderRefundSummary({
      payment_method: 'online',
      provider_payment_id: null,
      refund_status: 'none',
      provider_refund_id: null,
      total: 120,
    });
    expect(unpaid.pillLabel).toBe('Not charged');
    expect(unpaid.canViewRefund).toBe(false);

    const queued = getOrderRefundSummary({
      payment_method: 'online',
      provider_payment_id: 'pay_1',
      refund_status: 'processing',
      provider_refund_id: null,
      total: 3.7,
    });
    expect(queued.pillLabel).toBe('Refund queued');
    expect(queued.title).toBe('₹3.70 refund');
    expect(queued.canViewRefund).toBe(true);

    const initiated = getOrderRefundSummary({
      payment_method: 'online',
      provider_payment_id: 'pay_1',
      refund_status: 'processing',
      provider_refund_id: 'rfnd_1',
      total: 225,
    });
    expect(initiated.pillLabel).toBe('Processing');
    expect(initiated.title).toBe('₹225 refund');
    expect(initiated.canViewRefund).toBe(true);

    const completed = getOrderRefundSummary({
      payment_method: 'online',
      provider_payment_id: 'pay_1',
      refund_status: 'completed',
      provider_refund_id: 'rfnd_1',
      total: 225.5,
    });
    expect(completed.pillLabel).toBe('Refunded');
    expect(completed.title).toBe('₹225.50 refund');
    expect(completed.tone).toBe('green');

    const failed = getOrderRefundSummary({
      payment_method: 'online',
      provider_payment_id: 'pay_1',
      refund_status: 'failed',
      provider_refund_id: null,
      total: 100,
    });
    expect(failed.pillLabel).toBe('Needs help');
    expect(failed.needsSupport).toBe(true);
    expect(failed.tone).toBe('red');
  });
});
