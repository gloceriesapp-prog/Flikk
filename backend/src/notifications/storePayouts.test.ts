import { expect, it } from 'vitest';
import { payoutPushMessage } from './storePayouts.js';

it('says the amount and only the last 4 of the UTR, and routes to Payouts', () => {
  const message = payoutPushMessage({ id: 'n1', payout_id: 'p1', amount_paise: 47431, utr_last4: '5678' }, 'ExponentPushToken[x]');
  expect(message.body).toBe('₹474.31 has been sent to your account (UTR ending 5678). Tap to see the payment screenshot.');
  expect(message.data).toEqual({ type: 'store_payout', payoutId: 'p1', notificationId: 'n1' });
  expect(payoutPushMessage({ id: 'n2', payout_id: 'p2', amount_paise: 12000, utr_last4: '0001' }, 't').body).toMatch(/^₹120 has been sent/);
});
