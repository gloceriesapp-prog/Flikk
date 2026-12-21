import type { ComponentProps } from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { AddCardScreen } from '../src/screens/add-card/AddCardScreen';
import { payWithCard, CardPaymentError } from '../src/payments/card/cardPayment';
import { verifyPayment } from '../src/api/payments';
import { protectCardScreen } from '../src/payments/card/screenProtection';

jest.mock('../src/payments/card/cardPayment', () => ({
  ...jest.requireActual('../src/payments/card/cardPayment'),
  payWithCard: jest.fn(),
}));
jest.mock('../src/payments/card/screenProtection', () => ({ protectCardScreen: jest.fn(() => () => {}) }));
jest.mock('../src/api/payments', () => ({ verifyPayment: jest.fn(async () => ({ ok: true })) }));
jest.mock('../src/store/useAuthStore', () => ({ useAuthStore: { getState: () => ({ sessionEpoch: 1 }) } }));
jest.mock('../src/features/checkout-recovery/checkoutActivity', () => ({ beginCheckoutFlow: () => () => {} }));
jest.mock('../src/components/icons/iconly', () => ({ IconlyArrowLeft: () => null }));
jest.mock('../src/features/language/LocalizedText', () => ({ LocalizedText: jest.requireActual('react-native').Text }));
jest.mock('../src/features/language/translate', () => ({
  useLanguageRender: () => undefined,
  translateUI: (_k: string, values: Record<string, string> | undefined, fallback: string) =>
    fallback.replace(/\{(\w+)\}/g, (_m, key) => values?.[key] ?? ''),
}));
jest.mock('react-native-keyboard-controller', () => ({ KeyboardAwareScrollView: jest.requireActual('react-native').ScrollView }));

const replace = jest.fn();
const target = { orderId: 'order-1' };
const cardOrder = {
  provider: 'razorpay', providerOrderId: 'order_ABC', keyId: 'rzp_test_abc', amount: 225, amountPaise: 22500, currency: 'INR',
  environment: 'sandbox', expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(), customer: { contact: '+919876543210', email: 'a@b.co' },
};
const props = { route: { params: { target, paymentMethod: 'card', amount: 225, cardOrder, items: [{}, {}] } }, navigation: { replace } } as unknown as ComponentProps<typeof AddCardScreen>;

async function fill(view: Awaited<ReturnType<typeof render>>) {
  await fireEvent.changeText(view.getByLabelText('Card Number'), '4100280000001007');
  await fireEvent.changeText(view.getByLabelText('Valid Through (MM/YY)'), '1230');
  await fireEvent.changeText(view.getByLabelText('CVV'), '123');
  await fireEvent.changeText(view.getByLabelText('Name on Card'), 'Test User');
}

beforeEach(() => jest.clearAllMocks());

test('protects the screen, stays disabled until valid, and pays once even on a double tap', async () => {
  let finish: (value: unknown) => void = () => {};
  jest.mocked(payWithCard).mockImplementation(() => new Promise(resolve => { finish = resolve; }) as never);
  const view = await render(<AddCardScreen {...props} />);
  expect(protectCardScreen).toHaveBeenCalledTimes(1);
  expect(view.getByText('Add New Card')).toBeTruthy();
  expect(view.getByText('2 items. Total: ₹225')).toBeTruthy();
  const pay = view.getByRole('button', { name: 'Proceed to pay ₹225' });
  expect(pay.props.accessibilityState.disabled).toBe(true);
  await fill(view);
  expect(view.getByText('VISA')).toBeTruthy();
  const tap = view.getByRole('button', { name: 'Proceed to pay ₹225' });
  await fireEvent.press(tap);
  await fireEvent.press(tap); // second tap while the first payment is still open
  expect(payWithCard).toHaveBeenCalledTimes(1);
  finish({ razorpay_order_id: 'order_ABC', razorpay_payment_id: 'pay_1', razorpay_signature: 'a'.repeat(64) });
  await waitFor(() => expect(replace).toHaveBeenCalledWith('PaymentProcessing', expect.objectContaining({ target, appName: 'your card' })));
  expect(verifyPayment).toHaveBeenCalledWith(target, expect.objectContaining({ razorpay_payment_id: 'pay_1' }));
  // Card values never travel in navigation params.
  expect(JSON.stringify(replace.mock.calls)).not.toMatch(/4100280000001007|"123"/);
});

test('a declined card clears the card and shows retry or another method', async () => {
  jest.mocked(payWithCard).mockRejectedValue(new CardPaymentError('card_declined', false));
  const view = await render(<AddCardScreen {...props} />);
  await fill(view);
  await fireEvent.press(view.getByRole('button', { name: 'Proceed to pay ₹225' }));
  await waitFor(() => expect(view.getByText('Payment failed. Try again or choose another method.')).toBeTruthy());
  expect(view.getByLabelText('Card Number').props.value).toBe('');
  expect(view.getByLabelText('CVV').props.value).toBe('');
  expect(view.getByLabelText('Name on Card').props.value).toBe('Test User');
  await fireEvent.press(view.getByRole('button', { name: 'Choose another payment method' }));
  expect(replace).toHaveBeenCalledWith('PaymentRecovery', { target });
});

test('a non-card failure keeps the card but always clears the CVV', async () => {
  jest.mocked(payWithCard).mockRejectedValue(new CardPaymentError('payment_timed_out', false));
  const view = await render(<AddCardScreen {...props} />);
  await fill(view);
  await fireEvent.press(view.getByRole('button', { name: 'Proceed to pay ₹225' }));
  await waitFor(() => expect(view.getByText('Payment failed. Try again or choose another method.')).toBeTruthy());
  expect(view.getByLabelText('Card Number').props.value).toBe('4100 2800 0000 1007');
  expect(view.getByLabelText('CVV').props.value).toBe('');
});
