import { Alert } from 'react-native';
import type { RazorpayOrder } from '../../api/payments';
import { translateUI } from '../../features/language/translate';
import { MIN_SECONDS_TO_PAY, secondsLeftToPay } from './cardPayment';

// "2 items. Total: ₹74" under the Add New Card title.
export function cardCheckoutSubtitle(itemCount: number | undefined, amount: number): string {
  const total = amount.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return itemCount
    ? translateUI('card.subtitleItems', { value1: String(itemCount), value2: itemCount === 1 ? 'item' : 'items', value3: total }, '{value1} {value2}. Total: ₹{value3}')
    : translateUI('card.subtitleTotal', { value1: total }, 'Total: ₹{value1}');
}

// A payment started with under 3 minutes left could land after the order's
// reservation expires (refunded, not placed): review the order instead.
export function hasTimeToPay(order: RazorpayOrder, review: () => void): boolean {
  if (secondsLeftToPay(order) >= MIN_SECONDS_TO_PAY) return true;
  Alert.alert('Not enough time to pay', 'This checkout is about to close. Review your order to pay again or switch to cash on delivery.',
    [{ text: 'Review order', onPress: review }]);
  return false;
}
