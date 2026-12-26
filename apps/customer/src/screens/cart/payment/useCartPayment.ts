import { readAttempt, closeSavedAttempt, saveAttempt, clearAttempt, clearCommittedAttempt, newAttemptId, findAttempt, attemptTarget } from '../../../features/checkout-recovery/attemptStorage';
import { beginCheckoutFlow } from '../../../features/checkout-recovery/checkoutActivity';
// Cart owns explicit order confirmation; choosing a method never starts payment.
// See ../README.md for confirmation, persistence and navigation flows.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CheckoutQuote } from '../../../api/checkout';
import { fetchCheckoutQuote } from '../../../api/checkout';
import { quotedCartItems, quoteHasPriceChanges, matchesQuotedLine } from '../quote/quoteItems';
import type { CartItem } from '../../../store/useCartStore';
import { attemptCartKey, checkoutItems, cartPurchaseSignature } from '../../../store/cartIdentity';
import { Alert } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { failureReason, paymentKind, track } from '../../../analytics/events';
import { createOrder } from '../../../api/orders';
import { createTrip } from '../../../api/trips';
import type { ApiAddress } from '../../../api/addresses';
import { useAuthStore } from '../../../store/useAuthStore';
import { fetchAvailableWallets, fetchNetbankingBanks, fetchPendingPayments, recoverPayment, createPaymentOrder, verifyPayment, fetchPaymentPreference, rememberPaymentMethod } from '../../../api/payments';
import { popularUpiApps } from '../../../payments/popularUpiApps';
import { openRazorpayCheckout } from '../../../payments/openRazorpayCheckout';
import { canPayCardInApp, cardSdkAvailable, CardPaymentError, MIN_SECONDS_TO_PAY, payWithCard, secondsLeftToPay } from '../../../payments/card/cardPayment';
import type { CardFailure } from '../../../payments/card/AddCardForm';
import type { CardFormSheetProps } from '../../../payments/card/CardFormSheet';
import { cardCheckoutSubtitle } from '../../../payments/card/cardCheckout';
import type { CardFields } from '../../../payments/card/cardValidation';
import { useIsFocused } from '@react-navigation/native';
import { usePaymentReceiptEmail } from '../../../payments/usePaymentReceiptEmail';
import { usesIosUpiCheckout } from '../../../payments/iosUpiCheckout';
import { requiresUpiReceiptEmail } from '../../../payments/upiReceiptRequirement';
import { prepareUpiIntent, usesDirectUpiIntent } from '../../../payments/upiIntent';
import type { UpiApp } from '../../../payments/upiApps';
import { detectInstalledUpiApps } from '../../../payments/installedUpiApps';
import { keepsCheckoutAttempt } from './attemptPolicy';
import { confirmAddressMismatch } from './addressDistanceGuard';
import { cachedPaymentMethods, rememberPaymentMethods, type PaymentMethodState } from './methodCache';
import { selectCartStoreCount, useCartStore } from '../../../store/useCartStore';
import { blocksPayment, formatIstMinute } from '../../../utils/operatingHours';
import { useOrderingHours } from '../../../utils/useOperatingHours';
import { availablePaymentMethod, type PaymentMethod } from '../../../payments/paymentMethod';
import { usePaymentAvailability } from '../../../payments/usePaymentAvailability';
import type { AppStackParamList } from '../../../navigation/types';

interface Props {
  navigation: NativeStackScreenProps<AppStackParamList, 'Cart'>['navigation'];
  selectedAddress: ApiAddress | null;
  quote?: CheckoutQuote;
  onQuoteChanged: () => void;
  selectedPaymentMethod?: PaymentMethod;
  selectedWallet?: import('../../../payments/paymentMethod').WalletSelection;
  selectedNetbankingBank?: import('../../../api/payments').NetbankingBank;
  // A fresh value (Payment options → Add New Card) opens the card form.
  openAddCardRequest?: number;
}

export function useCartPayment({ navigation, selectedAddress, selectedPaymentMethod, selectedWallet, selectedNetbankingBank, quote, onQuoteChanged, openAddCardRequest }: Props) {
  // Add New Card form over the cart (Instamart-style): the card typed there is
  // passed to handlePay as an argument only, never stored or navigated.
  const [cardFormOpen, setCardFormOpen] = useState(false);
  // Retain the reserved order while CardFormSheet stays open after a decline
  // so retrying reuses the exact same order & Razorpay order without losing
  // non-card fields (number/expiry/name).
  const activeCardAttempt = useRef<{
    payTarget: { orderId: string } | { tripId: string };
    providerOrder: Awaited<ReturnType<typeof createPaymentOrder>>;
    orderSummary: Parameters<typeof goToOrderPlaced>[0];
    orderedItems: CartItem[];
    deliveryAddress: string;
    confirmedAmount: number;
  } | null>(null);
  const closeCardForm = () => {
    activeCardAttempt.current = null;
    setCardFormOpen(false);
  };
  const focused = useIsFocused();
  useEffect(() => navigation.addListener('blur', () => { activeCardAttempt.current = null; setCardFormOpen(false); }), [navigation]);

  const receiptEmail = usePaymentReceiptEmail();
  const items = useCartStore((state) => state.items);
  const orderingHours = useOrderingHours();
  const storeCount = useCartStore(selectCartStoreCount);
  const isMultiStore = storeCount > 1;
  const appliedPromo = useCartStore((state) => state.appliedPromo);
  const promoCode = appliedPromo?.code;
  const tipAmount = useCartStore((state) => state.tipAmount);
  const grandTotal = quote?.bill.total ?? null;
  const clear = useCartStore((state) => state.clear);

  const accessToken = useAuthStore((state) => state.accessToken);
  const [methodState, setMethodState] = useState<PaymentMethodState | null>(() => cachedPaymentMethods(accessToken));
  const methodsReady = methodState !== null && methodState.token === accessToken;
  const savedMethod = methodsReady ? methodState.method : null;
  const upiApps = methodsReady ? methodState.apps : [];
  const placingOrder = useRef(false);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const preference = accessToken ? fetchPaymentPreference().catch(() => ({ method: null })) : Promise.resolve({ method: null });
    Promise.all([detectInstalledUpiApps().catch(() => [] as UpiApp[]), preference]).then(([apps, saved]) => {
      if (cancelled) return;
      const next = { token: accessToken, method: saved.method, apps: popularUpiApps(apps) };
      rememberPaymentMethods(next);
      setMethodState(next);
    });
    return () => { cancelled = true; };
  }, [accessToken]);
  const ownerEpoch = useRef(useAuthStore.getState().sessionEpoch).current;
  const stillOwner = () => useAuthStore.getState().sessionEpoch === ownerEpoch;
  const chosenMethod = selectedPaymentMethod;
  // A method admin switched off is dropped, so the cart asks for another one.
  const { allowed } = usePaymentAvailability();
  const paymentMethod = availablePaymentMethod(chosenMethod ?? savedMethod, upiApps, allowed);
  const latestSelection = useRef({ addressId: selectedAddress?.id, paymentMethod, bankCode: selectedNetbankingBank?.code, walletContact: selectedWallet?.contact });
  useLayoutEffect(() => {
    latestSelection.current = { addressId: selectedAddress?.id, paymentMethod, bankCode: selectedNetbankingBank?.code, walletContact: selectedWallet?.contact };
  }, [selectedAddress?.id, paymentMethod, selectedNetbankingBank?.code, selectedWallet?.contact]);
  const choosePayment = () => navigation.navigate('PaymentMethod', { selectedMethod: paymentMethod, selectedNetbankingBank: paymentMethod === 'netbanking' ? selectedNetbankingBank : undefined, selectedAddressId: selectedAddress?.id, amount: grandTotal ?? undefined });

  async function goToOrderPlaced(order: { orderId: string; orderNumber: string; placedAt: string; avgPrepMinutes: number | null; estimatedDeliveryMinutes?: number | null; estimatedDeliveryAt?: string | null; amount: number; items: CartItem[] }, methodLabel: string, successfulMethod: PaymentMethod) {
    if (!stillOwner()) return;
    const orderedItems = order.items;
    // Read before the cart is cleared: the booked day and slot, if any.
    const preorderLabel = useCartStore.getState().preorder?.label ?? null;
    void rememberPaymentMethod(successfulMethod, isMultiStore ? { tripId: order.orderId } : { orderId: order.orderId }).catch(() => {});
    const cached = cachedPaymentMethods(accessToken);
    if (cached) rememberPaymentMethods({ ...cached, method: successfulMethod });
    await clearCommittedAttempt(isMultiStore ? { tripId: order.orderId } : { orderId: order.orderId });
    if (!stillOwner()) return;
    if (cartPurchaseSignature(useCartStore.getState().items) === cartPurchaseSignature(orderedItems)) clear();
    navigation.navigate('OrderPlaced', {
      orderId: order.orderId,
      orderNumber: order.orderNumber,
      amount: order.amount,
      paymentMethodLabel: methodLabel,
      // Reached for cash on delivery or once an online payment is verified.
      paid: successfulMethod !== 'cod',
      isTrip: isMultiStore,
      estimatedDeliveryMinutes: order.estimatedDeliveryMinutes,
      estimatedDeliveryAt: order.estimatedDeliveryAt,
      preorderLabel,
    });
  }

  async function handlePay(card?: CardFields): Promise<CardFailure | void> {
    if (!stillOwner() || !paymentMethod || placingOrder.current || !methodsReady || !quote) return;
    if (!accessToken) { useAuthStore.getState().exitGuestMode(); return; }
    if (blocksPayment(orderingHours, !!useCartStore.getState().preorder)) {
      const msg = `Orders reopen at ${formatIstMinute(orderingHours.opensMinute)} IST. Your cart is saved.`;
      if (card) return { reason: null, cancelled: false, detail: msg };
      Alert.alert('We’re closed right now', msg);
      return;
    }
    if (items.length === 0) {
      const msg = 'Add something to your cart before checking out.';
      if (card) return { reason: null, cancelled: false, detail: msg };
      Alert.alert('Your cart is empty', msg);
      return;
    }
    if (!selectedAddress) {
      if (card) { closeCardForm(); }
      Alert.alert('Add a delivery address', 'Pick where this order should go before checking out.');
      navigation.navigate('AddressList');
      return;
    }
    placingOrder.current = true;
    setIsPlacingOrder(true);
    track('checkout_start', { method: paymentKind(paymentMethod), items: items.length });
    const endCheckoutFlow = beginCheckoutFlow();
    try {
      // Retry directly on the already-reserved Razorpay order when the card
      // sheet stayed open after a bank decline or cancel.
      const existingCard = card ? activeCardAttempt.current : null;
      if (card && existingCard) {
        if (secondsLeftToPay(existingCard.providerOrder) < MIN_SECONDS_TO_PAY) {
          closeCardForm();
          navigation.navigate('AddCard', {
            target: existingCard.payTarget, paymentMethod: 'card', amount: existingCard.confirmedAmount,
            order: existingCard.orderSummary, items: existingCard.orderedItems, deliveryAddress: existingCard.deliveryAddress,
            isTrip: isMultiStore, expiresAt: existingCard.providerOrder.expiresAt, cardOrder: existingCard.providerOrder,
          });
          return;
        }
        try {
          const result = await payWithCard(existingCard.providerOrder, card);
          if (!stillOwner()) return;
          const verified = await verifyPayment(existingCard.payTarget, result).catch(() => ({ ok: false }));
          if (!stillOwner()) return;
          activeCardAttempt.current = null;
          if (verified.ok) await goToOrderPlaced(existingCard.orderSummary, 'Online payment', 'card');
          else navigation.navigate('PaymentProcessing', {
            target: existingCard.payTarget, paymentMethod: 'card', amount: existingCard.confirmedAmount,
            order: existingCard.orderSummary, items: existingCard.orderedItems, deliveryAddress: existingCard.deliveryAddress,
            isTrip: isMultiStore, expiresAt: existingCard.providerOrder.expiresAt, appName: 'your card',
          });
        } catch (error) {
          if (!stillOwner()) return;
          if (error instanceof CardPaymentError) {
            track('payment_failed', { method: 'online', reason: error.cancelled ? 'cancelled' : 'declined' });
            return { reason: error.reason, cancelled: error.cancelled, detail: error.detail };
          }
          activeCardAttempt.current = null;
          navigation.navigate('PaymentProcessing', {
            target: existingCard.payTarget, paymentMethod: 'card', amount: existingCard.confirmedAmount,
            order: existingCard.orderSummary, items: existingCard.orderedItems, deliveryAddress: existingCard.deliveryAddress,
            isTrip: isMultiStore, expiresAt: existingCard.providerOrder.expiresAt, appName: 'your card',
          });
        }
        return;
      }
      // Guard against ordering to the wrong saved address when live GPS says
      // the customer is >300m away. Skipped on retry of an already-reserved order.
      const addressChoice = await confirmAddressMismatch(selectedAddress);
      if (!stillOwner()) return;
      if (addressChoice === 'change') {
        if (card) closeCardForm();
        navigation.navigate('AddressList');
        return;
      }
      if (paymentMethod.startsWith('wallet:')) {
        if (selectedWallet?.method === paymentMethod && !/^\+91[6-9]\d{9}$/.test(selectedWallet.contact)) {
          throw new Error('Enter a valid wallet mobile number in payment methods.');
        }
        const { wallets } = await fetchAvailableWallets();
        if (!stillOwner()) return;
        if (!wallets.some(wallet => `wallet:${wallet.code}` === paymentMethod)) {
          throw new Error('This wallet is unavailable. Choose another payment method.');
        }
      }
      if (paymentMethod === 'netbanking' && selectedNetbankingBank) {
        const { banks } = await fetchNetbankingBanks();
        if (!stillOwner()) return;
        if (!banks.some(bank => bank.code === selectedNetbankingBank.code)) {
          throw new Error('This bank is no longer available. Choose another bank in payment methods.');
        }
      }
      if (usesDirectUpiIntent(paymentMethod) || usesIosUpiCheckout(paymentMethod)) {
        const requiresEmail = await requiresUpiReceiptEmail(paymentMethod);
        if (!stillOwner()) return;
        if (requiresEmail) {
          const email = await receiptEmail.requestEmail();
          if (!stillOwner() || !email) return;
        }
      }
      const cartKey = attemptCartKey(items, promoCode, tipAmount);
      let saved = await readAttempt();
      if (saved) {
        const committed = await findAttempt(saved.id);
        if (committed?.result) {
          navigation.navigate('PaymentRecovery', { target: attemptTarget({ ...committed, result: committed.result! }) });
          return;
        }
        if (saved.cartKey !== cartKey || saved.input.address_id !== selectedAddress.id
          || saved.input.payment_method !== (paymentMethod === 'cod' ? 'cod' : 'online') || saved.kind !== (isMultiStore ? 'trip' : 'order')) {
          // The cart changed since an uncertain attempt. Close it server-side
          // (atomic with creation): either the old request already committed
          // (recover THAT order) or it is fenced forever and this cart starts
          // a fresh attempt. Never replay the old cart.
          const closed = await closeSavedAttempt(saved);
          if (closed.result) {
            navigation.navigate('PaymentRecovery', { target: attemptTarget({ ...closed, result: closed.result }) });
            return;
          }
          await clearAttempt(saved.id);
          saved = null;
        }
      }
      const pending = await fetchPendingPayments();
      if (pending[0]) {
        navigation.navigate('PaymentRecovery', { target: pending[0] });
        return;
      }
      // Always recheck before creation. An alert is explicit consent; cancelling
      // refreshes the bill without placing an order or starting payment.
      const input = checkoutItems(items);
      const freshQuote = await fetchCheckoutQuote(input, promoCode, selectedAddress.id, tipAmount);
      onQuoteChanged();
      if (freshQuote.version !== quote.version || quoteHasPriceChanges(items, freshQuote)) {
        const changes = freshQuote.items.flatMap((line) => {
          const source = items.find((item) => matchesQuotedLine(item, line));
          return source && source.price !== line.unit_price_at_order
            ? [`${source.name}: ₹${source.price} → ₹${line.unit_price_at_order}`] : [];
        }).slice(0, 5);
        const confirmed = await new Promise<boolean>((resolve) => Alert.alert('Review your updated bill',
          `${changes.length ? changes.join('\n') + '\n\n' : ''}Total payable: ₹${freshQuote.bill.total.toFixed(2)}. Continue with these prices and fees?`,
          [{ text: 'Review cart', style: 'cancel', onPress: () => resolve(false) },
            { text: 'Confirm and order', onPress: () => resolve(true) }],
          { cancelable: true, onDismiss: () => resolve(false) }));
        // Pay can start from Choose how to pay: show the cart to review.
        if (!confirmed) { navigation.popTo('Cart'); return; }
      }
      // Cart/address changes while a request or confirmation is pending
      // invalidate this attempt rather than ordering an earlier selection.
      if (JSON.stringify(checkoutItems(useCartStore.getState().items)) !== JSON.stringify(input)
        || useCartStore.getState().appliedPromo?.code !== promoCode
        || useCartStore.getState().tipAmount !== tipAmount
        || latestSelection.current.addressId !== selectedAddress.id
        || latestSelection.current.paymentMethod !== paymentMethod
        || latestSelection.current.bankCode !== selectedNetbankingBank?.code
        || latestSelection.current.walletContact !== selectedWallet?.contact) {
        throw new Error('Your cart changed. Review it before ordering.');
      }
      if (!stillOwner()) return;
      const orderedItems = quotedCartItems(items, freshQuote);
      const intendedPaymentMethod: 'cod' | 'online' = paymentMethod === 'cod' ? 'cod' : 'online';

      const attemptId = saved?.id ?? await newAttemptId();
      if (!stillOwner()) return;
      const common = { attempt_id: attemptId, address_id: selectedAddress.id, items: checkoutItems(orderedItems),
        quote_token: freshQuote.token, promo_code: promoCode, payment_method: intendedPaymentMethod,
        ...(tipAmount > 0 ? { tip_amount: tipAmount } : {}) };
      const cartSlot = useCartStore.getState().preorder;
      const orderInput = { ...common, store_id: items[0]!.storeId,
        ...(cartSlot ? { preorder: { date: cartSlot.date, slot_id: cartSlot.slotId } } : {}) };
      // Await durable persistence BEFORE submitting the order request.
      await saveAttempt({ id: attemptId, kind: isMultiStore ? 'trip' : 'order',
        input: isMultiStore ? common : orderInput, cartKey });
      if (!stillOwner()) return;
      const paymentRecord = isMultiStore ? await createTrip(common) : await createOrder(orderInput);

      const confirmedAmount = Number(paymentRecord.total);
      // Compare in paise, not raw rupee floats — the persisted order/trip total
      // and the quote total are JSON floats that can differ by a sub-paisa
      // representation error (most likely on the multi-store trip path, where
      // the total is summed from per-leg fees). A strict !== there would throw
      // a false "contact support" on a legitimately-created order.
      if (Math.round(confirmedAmount * 100) !== Math.round(freshQuote.bill.total * 100)) throw new Error('The order total could not be verified. Contact support before paying.');
      const orderSummary = isMultiStore
        ? {
            orderId: paymentRecord.id,
            amount: confirmedAmount,
            items: orderedItems,
            estimatedDeliveryMinutes: paymentRecord.estimated_delivery_minutes,
            estimatedDeliveryAt: paymentRecord.estimated_delivery_at,
            orderNumber: `TRIP-${paymentRecord.id.slice(0, 6).toUpperCase()}`,
            placedAt: (paymentRecord as { created_at: string }).created_at,
            avgPrepMinutes: null,
          }
        : {
            orderId: paymentRecord.id,
            amount: confirmedAmount,
            items: orderedItems,
            estimatedDeliveryMinutes: paymentRecord.estimated_delivery_minutes,
            estimatedDeliveryAt: paymentRecord.estimated_delivery_at,
            orderNumber: (paymentRecord as { order_number: string }).order_number,
            placedAt: (paymentRecord as { placed_at: string }).placed_at,
            avgPrepMinutes: (paymentRecord as { avg_prep_minutes?: number | null }).avg_prep_minutes ?? null,
          };

      if (paymentMethod === 'cod') {
        await goToOrderPlaced(orderSummary, 'Cash on Delivery', 'cod');
        return;
      }

      const payTarget = isMultiStore ? { tripId: paymentRecord.id } : { orderId: paymentRecord.id };
      const deliveryAddress = selectedAddress ? `${selectedAddress.label} · ${selectedAddress.line1}` : 'your saved address';
      if (usesDirectUpiIntent(paymentMethod)) {
        const session = await prepareUpiIntent(payTarget, paymentMethod);
        if (!stillOwner()) return;
        if (session.amountPaise !== Math.round(confirmedAmount * 100)) throw new Error('The UPI amount does not match your order.');
        navigation.navigate('PaymentProcessing', {
          target: payTarget, appName: upiApps.find(app => paymentMethod === `upi_app:${app.id}`)?.name ?? 'your UPI app',
          paymentMethod, amount: confirmedAmount, order: orderSummary, items: orderedItems,
          deliveryAddress, isTrip: isMultiStore, expiresAt: session.expiresAt, upiIntent: session,
        });
        return;
      }
      // The SDK owns UPI app hand-off, card entry and bank selection. Its
      // callback is never enough to show a receipt: verify captured state.
      const providerOrder = await createPaymentOrder(payTarget);
      if (!stillOwner()) return;
      if (usesIosUpiCheckout(paymentMethod)) {
        navigation.navigate('PaymentProcessing', {
          target: payTarget, appName: upiApps.find(app => paymentMethod === `upi_app:${app.id}`)?.name ?? 'your UPI app',
          paymentMethod, amount: confirmedAmount, order: orderSummary, items: orderedItems,
          deliveryAddress, isTrip: isMultiStore, expiresAt: providerOrder.expiresAt, iosUpiOrder: providerOrder,
        });
        return;
      }
      // Card: our own form, then Razorpay and the bank do the rest (OTP page,
      // authorisation). Keep CardFormSheet open on decline/cancel so non-card
      // fields stay intact and retry reuses the exact same reserved order.
      if (paymentMethod === 'card' && card && !canPayCardInApp(providerOrder)) {
        return { reason: null, cancelled: false, detail: 'Add your mobile number in Profile to pay by card, or choose another payment method.' };
      }
      if (paymentMethod === 'card' && canPayCardInApp(providerOrder)) {
        const processing = { target: payTarget, paymentMethod, amount: confirmedAmount, order: orderSummary, items: orderedItems,
          deliveryAddress, isTrip: isMultiStore, expiresAt: providerOrder.expiresAt };
        if (!card || secondsLeftToPay(providerOrder) < MIN_SECONDS_TO_PAY) {
          // No typed card yet (or too little time): the reserved order's own form decides.
          closeCardForm();
          navigation.navigate('AddCard', { ...processing, cardOrder: providerOrder });
          return;
        }
        try {
          const result = await payWithCard(providerOrder, card);
          if (!stillOwner()) return;
          const verified = await verifyPayment(payTarget, result).catch(() => ({ ok: false }));
          if (!stillOwner()) return;
          activeCardAttempt.current = null;
          if (verified.ok) await goToOrderPlaced(orderSummary, 'Online payment', paymentMethod);
          else navigation.navigate('PaymentProcessing', { ...processing, appName: 'your card' });
        } catch (error) {
          if (!stillOwner()) return;
          // Declined or cancelled at the bank: keep the sheet open and retry
          // on the SAME reserved order (preserving number/expiry/name on
          // non-card failures). Any unclear outcome checks payment status.
          if (error instanceof CardPaymentError) {
            track('payment_failed', { method: 'online', reason: error.cancelled ? 'cancelled' : 'declined' });
            activeCardAttempt.current = { payTarget, providerOrder, orderSummary, orderedItems, deliveryAddress, confirmedAmount };
            return { reason: error.reason, cancelled: error.cancelled, detail: error.detail };
          }
          activeCardAttempt.current = null;
          navigation.navigate('PaymentProcessing', { ...processing, appName: 'your card' });
        }
        return;
      }
      // Customers can change methods inside secure checkout, so the receipt
      // must not falsely claim that a preferred UPI app/card actually charged.
      const label = 'Online payment';
      const result = await openRazorpayCheckout(providerOrder, paymentMethod, paymentMethod === 'netbanking' ? selectedNetbankingBank : undefined, selectedWallet?.method === paymentMethod ? selectedWallet.contact : undefined);
      if (!stillOwner()) return;
      const verified = await verifyPayment(payTarget, result).catch(() => ({ ok: false }));
      if (!stillOwner()) return;
      if (verified.ok) await goToOrderPlaced(orderSummary, label, paymentMethod);
      else navigation.navigate('PaymentProcessing', {
        target: payTarget, appName: 'your payment provider', paymentMethod,
        amount: confirmedAmount, order: orderSummary, items: orderedItems,
        deliveryAddress, isTrip: isMultiStore, expiresAt: providerOrder.expiresAt,
      });
    } catch (err) {
      if (!stillOwner()) return;
      track('payment_failed', { method: paymentKind(paymentMethod), reason: failureReason(err) });
      // A lost create/payment response keeps the attempt durable. Never
      // advertise a brand-new order while this result remains uncertain.
      try {
        const saved = await readAttempt();
        const committed = saved ? await findAttempt(saved.id) : null;
        if (saved && !committed?.result && !keepsCheckoutAttempt(err)) {
          // Definitive rejection: nothing committed. Fence and drop the key so
          // the next tap builds a fresh attempt from the current cart.
          try {
            const closed = await closeSavedAttempt(saved);
            if (closed.result) { navigation.navigate('PaymentRecovery', { target: attemptTarget({ ...closed, result: closed.result }) }); return; }
          } catch (closeErr) {
            // ATTEMPT_CONFLICT etc.: the key is unusable for this cart anyway.
            if (keepsCheckoutAttempt(closeErr)) throw closeErr;
          }
          await clearAttempt(saved.id);
        }
        if (committed?.result) {
          const target = attemptTarget({ ...committed, result: committed.result! });
          await recoverPayment(target);
          navigation.navigate('PaymentRecovery', { target });
          return;
        }
      } catch { /* Retain the attempt for the next authenticated retry. */ }
      onQuoteChanged();
      const message = err instanceof Error ? err.message : 'Please try again.';
      if (card) return { reason: null, cancelled: false, detail: message };
      Alert.alert('Could not place order', message);
    } finally {
      endCheckoutFlow();
      placingOrder.current = false;
      setIsPlacingOrder(false);
    }
  }

  // Card selected: Place order opens the Add New Card form; its Proceed
  // places the order and pays. No email step: it is off on our Razorpay account.
  function openCardForm() {
    if (!accessToken) { useAuthStore.getState().exitGuestMode(); return; }
    setCardFormOpen(true);
  }
  const placeOrder = () => (paymentMethod === 'card' && cardSdkAvailable() ? openCardForm() : handlePay());
  // Payment options → Add New Card: only a new request opens the form.
  const [seenAddCardRequest, setSeenAddCardRequest] = useState(openAddCardRequest);
  if (openAddCardRequest !== seenAddCardRequest) {
    setSeenAddCardRequest(openAddCardRequest);
    if (openAddCardRequest && accessToken && cardSdkAvailable()) setCardFormOpen(true);
  }
  const cardSheet: CardFormSheetProps = {
    visible: cardFormOpen && focused, subtitle: cardCheckoutSubtitle(items.length, grandTotal ?? 0), amount: grandTotal ?? 0,
    onClose: closeCardForm,
    onProceed: handlePay,
  };
  return { receiptEmailForm: receiptEmail.emailForm, cardSheet, paymentMethod, upiApps, grandTotal, isPlacingOrder, methodsReady, choosePayment, placeOrder };
}
