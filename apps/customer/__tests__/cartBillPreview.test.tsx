import { fireEvent, render } from '@testing-library/react-native';
import { CartBillPreview } from '../src/screens/cart/components/CartBillPreview';
import { estimateCartBill } from '../src/screens/cart/quote/billEstimate';
import type { CartItem } from '../src/store/useCartStore';
import type { DeliverySettings } from '../src/api/deliverySettings';
import type { CheckoutQuote } from '../src/api/checkout';

jest.mock('../src/components/RupeePrice', () => {
  const { Text } = jest.requireActual('react-native');
  return { RupeePrice: ({ amount, strike }: { amount: string; strike?: boolean }) => <Text>{`${strike ? 'original ' : ''}₹${amount}`}</Text> };
});
jest.mock('../src/components/icons/IconlyClose', () => ({ IconlyClose: () => null }));
jest.mock('../src/components/icons/IconlyReceipt', () => ({ IconlyReceipt: () => null }));
const items: CartItem[] = [{ id: 'product', productId: 'product', storeId: 'shop', name: 'Milk', weight: '1 L', price: 100, originalPrice: 120, quantity: 2 }];
const settings: DeliverySettings = { flatDeliveryFee: 27, handlingFee: 6, freeDeliveryEnabled: false, freeDeliveryThreshold: 199, estimatedDeliveryMinutes: 12, extraStopFee: 15 };

it('estimates conditional handling from the final delivery charge while preserving legacy settings', () => {
  const fees = { ...settings, handlingFee: 6.7, freeDeliveryHandlingFee: 9 };
  expect(estimateCartBill(items, fees)).toMatchObject({ handlingFee: 6.7, total: 233.7 });
  expect(estimateCartBill(items, { ...fees, freeDeliveryEnabled: true })).toMatchObject({ handlingFee: 9, total: 209 });
  expect(estimateCartBill(items, { ...fees, flatDeliveryFee: 0 })).toMatchObject({ handlingFee: 9, total: 209 });
  expect(estimateCartBill(items, { ...fees, freeDeliveryEnabled: true, freeDeliveryHandlingFee: 0 })).toMatchObject({ handlingFee: 0, total: 200 });
  expect(estimateCartBill(items, { ...settings, freeDeliveryEnabled: true })).toMatchObject({ handlingFee: 6, total: 206 });
});

it('keeps the real bill visible during availability refreshes and errors', async () => {
  const bill = estimateCartBill(items, settings)!;
  const quote = { bill: { ...bill, deliveryFee: 0, baseDeliveryFee: 0, total: 206 } } as CheckoutQuote;
  const retry = jest.fn();
  const view = await render(<CartBillPreview quote={quote} items={items} settings={settings} tip={0} refreshing onRetry={retry} />);
  expect(view.getByText('Order breakdown')).toBeTruthy();
  expect(view.getByText('₹206.00')).toBeTruthy();
  expect(view.getByText('₹6.00')).toBeTruthy();
  expect(view.queryByText(/Estimated bill/)).toBeNull();
  await fireEvent.press(view.getByLabelText('Refresh cart bill'));
  expect(retry).toHaveBeenCalledTimes(1);
});
it('shows a clearly labelled estimate on first open when the server cannot price the cart', async () => {
  const view = await render(<CartBillPreview items={items} settings={settings} tip={0} refreshing={false} />);
  expect(view.getByText('Order breakdown')).toBeTruthy();
  expect(view.getByText('₹233.00')).toBeTruthy();
  expect(view.getByText(/Estimated bill/)).toBeTruthy();
  expect(view.queryByText('FREE')).toBeNull();
});
it('does not invent fee amounts without cached settings', async () => {
  const view = await render(<CartBillPreview items={items} tip={0} refreshing={false} />);
  expect(view.getByText('₹200.00')).toBeTruthy();
  expect(view.getAllByText('To be confirmed')).toHaveLength(2);
  expect(view.queryByText('FREE')).toBeNull();
});
it('uses only known fee rules for a multi-store estimate and never grants an unverified offer', () => {
  const multi = [...items, { ...items[0], id: 'other', productId: 'other', storeId: 'second', quantity: 1 }];
  expect(estimateCartBill(multi, settings, 10)).toMatchObject({ deliveryFee: 42, handlingFee: 6, discountAmount: 0, tipAmount: 10, total: 358 });
  expect(estimateCartBill(multi, { ...settings, extraStopFee: undefined })).toBeUndefined();
  expect(estimateCartBill(items, { ...settings, freeDeliveryEnabled: true })).toMatchObject({ deliveryFee: 0, handlingFee: 6, total: 206 });
});
