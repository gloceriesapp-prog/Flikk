import { useCallback } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { verifyPayment } from '../../api/payments';
import { useAuthStore } from '../../store/useAuthStore';
import { beginCheckoutFlow } from '../../features/checkout-recovery/checkoutActivity';
import type { AppStackParamList } from '../../navigation/types';
import { AddCardForm, type CardFailure } from '../../payments/card/AddCardForm';
import { CardPaymentError, payWithCard } from '../../payments/card/cardPayment';
import type { CardFields } from '../../payments/card/cardValidation';
import { cardCheckoutSubtitle, hasTimeToPay } from '../../payments/card/cardCheckout';

type Props = NativeStackScreenProps<AppStackParamList, 'AddCard'>;

// Card form for an order that is already reserved: a retry after the bank
// declined, or paying a saved order from recovery. Payment goes to the same
// Razorpay order; success hands over to PaymentProcessing, which waits for
// the backend to confirm the captured payment.
export function AddCardScreen({ route, navigation }: Props) {
  const { cardOrder, target, failure, ...processing } = route.params;
  const leave = useCallback(() => navigation.replace('PaymentRecovery', { target }), [navigation, target]);

  async function pay(card: CardFields): Promise<CardFailure | void> {
    if (!hasTimeToPay(cardOrder, leave)) return;
    const epoch = useAuthStore.getState().sessionEpoch;
    const owner = () => useAuthStore.getState().sessionEpoch === epoch;
    const endFlow = beginCheckoutFlow();
    try {
      const result = await payWithCard(cardOrder, card);
      if (!owner()) return;
      await verifyPayment(target, result).catch(() => null);
      if (owner()) navigation.replace('PaymentProcessing', { ...processing, target, appName: 'your card' });
    } catch (error) {
      if (!owner()) return;
      if (error instanceof CardPaymentError) return { reason: error.reason, cancelled: error.cancelled, detail: error.detail };
      // Unclear outcome: check the same order, never pay again.
      navigation.replace('PaymentProcessing', { ...processing, target, appName: 'your card' });
    } finally {
      endFlow();
    }
  }

  return <AddCardForm subtitle={cardCheckoutSubtitle(processing.items?.length, processing.amount)} amount={processing.amount}
    onBack={leave} onOtherMethod={leave} onProceed={pay} initialFailure={failure} />;
}
