import { CartTipSheet } from './components/CartTipSheet';
import { CartRecipientCard } from './components/CartRecipientCard';
import { CartOutOfStockNotice } from './components/CartOutOfStockNotice';
import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
import { locationFromAddress } from '../../features/delivery-address/mapAddress';
import { useDeliveryEstimateMinutes, useDeliveryWindow, useDeliverySettings } from '../../api/deliverySettings';
import { formatWindow, productDeliveryCategories } from '../../utils/deliveryWindow';
import { useCopy } from '../../api/appConfig';
import { CART_COLORS, cartStyles } from './cartStyles';
import { etaRange } from './etaRange';
import { useFeatureFlags } from '../../api/featureFlags';
// Reached from CartBar's "View cart" tap (see components/CartBar/CartBar.tsx)
// or the bottom nav. Payment selection and order placement live in the
// cart footer; payment/useCartPayment owns the confirmed payment flow.
//
// Page bg is #F1F2F4 with white rounded cards stacked on it (items,
// BillDetailsCard) rather than one continuous white
// sheet — matches the reference. Items card: "N items" header + a dashed
// divider, then one CartItemRow per item.
//
// YouMayAlsoLikeRow ("You might also need these") is gone — per an
// explicit ask to strip every product-card dummy dataset out of the app;
// its product pool was entirely fabricated (a random pick across four
// per-tab mock lists). Re-add once a real recommendation feed exists.
//
// Optional tips use the server quote; address instructions use the owned address API.

import { useEffect, useMemo, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { ShoppingBasket03Icon } from '@hugeicons/core-free-icons';
import { Alert, Pressable, View } from 'react-native';
import { RupeePrice } from '../../components/RupeePrice';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppIcon } from '../../components/AppIcon';
import { colors } from '../../theme/tokens';
import { fetchAddresses, setDefaultAddress } from '../../api/addresses';
import { ApiError } from '../../api/client';
import { groupCartItemsByStore, selectCartTotalPrice, useCartStore } from '../../store/useCartStore';
import { useLocationStore } from '../../store/useLocationStore';
import { deliveryAddressIssue } from '../../features/delivery-address/addressReadiness';
import { cartAddressForLocation } from '../../features/delivery-address/matchSavedAddress';
import { useAuthStore } from '../../store/useAuthStore';
import { AddressSelectSheet } from './components/AddressSelectSheet';
import { CartItemRow } from './components/CartItemRow';
import { StoreClosedNotice } from './components/StoreClosedNotice';
import { CartPaymentBar } from './components/CartPaymentBar';
import { useCartPayment } from './payment/useCartPayment';
import { CardFormSheet } from '../../payments/card/CardFormSheet';
import { CartCheckoutFooter } from './components/CartCheckoutFooter';
import { CartFooterAddress } from './components/CartFooterAddress';
import { useCartAvailability } from './quote/useCartAvailability';
import { availabilityLineFor, useRemoveOutOfStock } from './quote/outOfStock';
import { useCheckoutQuote } from './quote/useCheckoutQuote';
import { quoteBlocksCheckout, quoteIsRepricing } from './quote/quoteGate';
import { useGuestEstimate } from './quote/useGuestEstimate';
import { useWelcomeOffer } from '../../features/welcome-offer/useWelcomeOffer';
import { welcomeBillHint } from '../../features/welcome-offer/messages';
import { GuestCheckoutBar } from './components/GuestCheckoutBar';
import { quotedCartItems, quoteHasPriceChanges, quoteMatchesCart } from './quote/quoteItems';
import { cartIdentity } from '../../store/cartIdentity';
import { FreeDeliveryProgressCard } from './components/FreeDeliveryProgressCard';
import { WelcomeOfferNotice } from './components/WelcomeOfferNotice';
import { ForgotToAddSection } from './components/ForgotToAddSection';
import { PromoCodeCard } from './components/PromoCodeCard';
import { RiderTipCard } from './components/RiderTipCard';
import { CartDeliveryInstructionsCard } from './delivery-preferences/CartDeliveryInstructionsCard';
import { CartBillPreview } from './components/CartBillPreview';
import { CancellationNoteCard } from './components/CancellationNoteCard';
import { CheckoutSkeleton } from './components/CheckoutSkeleton';
import { MorningSlotChooser, nextMorningSlot } from './components/MorningSlotChooser';
import { ScheduleChooser, scheduleChoiceValid } from './components/ScheduleChooser';
import { ScheduleInPreorderNotice } from './components/ScheduleInPreorderNotice';
import { useAppTileStore } from '../home/app-tiles/useAppTileStore';
import type { AppStackParamList } from '../../navigation/types';
import { useIsOutsideOperatingHours, useReopenLabel } from '../../utils/useOperatingHours';
import { CheckoutHeader, type CheckoutHeaderProps } from './components/CheckoutHeader';
import { CheckoutScrollLayout } from './components/CheckoutScrollLayout';

type Props = NativeStackScreenProps<AppStackParamList, 'Cart'>;

export function CartScreen({ navigation, route }: Props) {
  useLanguageRender();
  const location = useLocationStore(state => state.location);
  const locationHydrated = useLocationStore(state => state.isHydrated);
  const customerId = useAuthStore(state => state.customerId);
  const emptyTitle = useCopy('cart.empty.title');
  const emptySubtitle = useCopy('cart.empty.subtitle');
  const estimatedMinutes = useDeliveryEstimateMinutes();
  const feeSettings = useDeliverySettings();
  const tipAmount = useCartStore(state => state.tipAmount);
  const items = useCartStore((state) => state.items);
  // A slower category in the cart (e.g. fresh-cut meat) sets the whole order's time.
  const deliveryWindow = useDeliveryWindow(items.flatMap(productDeliveryCategories));
  const itemTotal = useCartStore(selectCartTotalPrice);
  // Pre-order cart: its delivery day + slot replaces the minutes estimate.
  const preorder = useCartStore((s) => s.preorder);
  // One group per store — the cart no longer forces every item into one
  // store (useCartStore's own header note); a cart spanning more than one
  // store renders as multiple "From {store}" mini-sections below instead
  // of a single flat list that silently implied they were all one order.
  // Memoized off `items` (already selected above, reference-stable) — see
  // groupCartItemsByStore's own note on why this can't be a plain zustand
  // selector.
  // ForgotToAddSection's own exclusion list — memoized off `items` for the
  // same reference-stability reason as storeGroups above.
  const cartItemIds = useMemo(() => items.map((item) => item.productId ?? item.id.split('::')[0]), [items]);
  const appliedPromo = useCartStore((state) => state.appliedPromo);
  const clearCart = useCartStore((state) => state.clear);

  const [addressSheetVisible, setAddressSheetVisible] = useState(false);
  const [tipSheetVisible, setTipSheetVisible] = useState(false);
  const [deliveryInstructionsPending, setDeliveryInstructionsPending] = useState(false);
  const [selectingAddressId, setSelectingAddressId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  // Real address-book check (api/addresses.ts) — not a guess: whether the
  // bottom bar can say "Checkout" at all depends on a saved address
  // actually existing. Refetches every time Cart mounts, same reasoning
  // as CheckoutScreen's own query — the address book can change between
  // visits (added, deleted) with no shared store to invalidate otherwise.
  //
  // enabled: !!accessToken — GET /addresses requires a real session
  // server-side. A guest can already add to cart and open this screen with
  // no token; firing this query anyway always 401s, and apiRequest's own
  // 401 handler (api/client.ts) responds by clearing auth state entirely
  // (accessToken/refreshToken/isGuest all reset), which instantly bounces
  // RootNavigator back to the login screen — the actual "error" a guest
  // saw tapping "View basket". Guarding it here means a guest simply sees
  // no saved address (same as someone with a real account and zero
  // addresses), not a forced logout.
  const accessToken = useAuthStore((state) => state.accessToken);
  const { data: addresses, isLoading: addressesLoading } = useQuery({
    queryKey: ['addresses', customerId],
    queryFn: fetchAddresses,
    enabled: !!accessToken,
  });
  // Checkout follows the confirmed Home pin. A different location must get
  // its own saved receiver/building details instead of using the old default.
  const selectedAddress = locationHydrated ? cartAddressForLocation(addresses ?? [], location) : null;
  // Before payment: a saved address for this exact pin, complete enough for
  // the rider (pin, house details, name). Until then Pay opens the address flow.
  const addressIssue = accessToken && locationHydrated && !addressesLoading ? deliveryAddressIssue(selectedAddress) : null;

  const addressSettled = locationHydrated && !addressesLoading;
  const cartFocused = useIsFocused();
  const availabilityQuery = useCartAvailability(selectedAddress?.id, addressSettled);
  // Out-of-stock lines leave the cart once a fresh check confirms them.
  const outOfStock = useRemoveOutOfStock(availabilityQuery.data, cartFocused && availabilityQuery.isSuccess && !availabilityQuery.isPlaceholderData && !availabilityQuery.isFetching);
  const orderingClosedIssue = availabilityQuery.data?.issues.find(issue => issue.code === 'PLATFORM_CLOSED');
  const storeClosed = availabilityQuery.data?.lines.some(line => line.status === 'STORE_CLOSED') ?? false;
  const quoteQuery = useCheckoutQuote(selectedAddress?.id);
  // A guest sees the same server-priced bill for the browsing pin (no
  // promo, tip or address); signing in replaces it with the real quote.
  const isGuest = !accessToken;
  const guestEstimate = useGuestEstimate();
  const welcomeOffer = useWelcomeOffer().data;
  const shownQuote = isGuest ? guestEstimate.data : quoteQuery.data;
  const quote = shownQuote && quoteMatchesCart(items, shownQuote) ? shownQuote : undefined;
  const isPreorderCart = items.some((item) => item.preorderMinQty != null);
  // Now / Schedule: the cart may (or, for pre-order fish, must) be booked
  // into one of tomorrow's slots.
  const schedule = !isPreorderCart ? quote?.schedule ?? null : null;
  // Shop or ordering closed right now, but the cart can still be booked for
  // tomorrow: Now is unavailable and checkout needs a slot.
  const closedButSchedulable = (storeClosed || !!orderingClosedIssue) && availabilityQuery.data?.scheduledEligible === true
    && !!schedule?.oneShop;
  // What actually blocks this cart as "closed" (nothing, once it's booked).
  const closedForCheckout = (storeClosed || !!orderingClosedIssue) && !(closedButSchedulable && preorder);
  const morning = !isPreorderCart && !schedule && quote?.morningSlots?.length ? nextMorningSlot(quote.morningSlots) : null;
  const setMorningSlot = useCartStore((s) => s.setMorningSlot);
  // Scheduling (slots, morning delivery) is offered only in Pre order mode;
  // everywhere else the cart is an immediate order. Pre-order product carts
  // keep their own booking.
  const scheduleMode = useAppTileStore((state) => state.selected === 'preorder');
  const offerScheduling = scheduleMode || isPreorderCart;
  useEffect(() => {
    if (!offerScheduling && preorder) setMorningSlot(null);
  }, [offerScheduling, preorder, setMorningSlot]);
  // Drop a booking the cart no longer qualifies for (items changed, or the
  // slot closed).
  useEffect(() => {
    if (!quote || isPreorderCart || !preorder) return;
    const stillValid = schedule ? scheduleChoiceValid(schedule, preorder)
      : morning?.slotId === preorder.slotId && morning.date === preorder.date;
    if (!stillValid) setMorningSlot(null);
  }, [quote, isPreorderCart, preorder, schedule, morning?.slotId, morning?.date, setMorningSlot]);
  const scheduleBlocked = (!!schedule?.required && (!schedule.oneShop || !preorder)) || (closedButSchedulable && !preorder);
  const minimumShortfall = quote?.minimumOrder?.shortfall ?? 0;
  const storeGroups = useMemo(() => {
    const pricedItems = quote ? quotedCartItems(items, quote) : [];
    return groupCartItemsByStore(items.map((item) => {
      const identity = cartIdentity(item);
      const priced = pricedItems.find((entry) => entry.productId === identity.productId
        && (!identity.variantId || entry.variantId === identity.variantId)
        && entry.optionId === identity.optionId && entry.cutSize === identity.cutSize && entry.serving === identity.serving);
      // Keep persisted line IDs so existing quantity controls also work for
      // legacy carts that resolve to a default variant on the server.
      return priced ? { ...item, price: priced.price, originalPrice: priced.originalPrice, weight: priced.weight } : item;
    }));
  }, [items, quote]);
  // Cached cart content and a display-only estimate remain visible while the
  // independent availability/quote requests refresh. Neither can enable payment.
  const firstLoad = !locationHydrated;
  const repricing = !quote && (isGuest ? guestEstimate.isFetching : quoteQuery.isFetching);
  const payment = useCartPayment({ navigation, selectedAddress, selectedPaymentMethod: route.params?.selectedPaymentMethod, selectedWallet: route.params?.selectedWallet, selectedNetbankingBank: route.params?.selectedNetbankingBank, openAddCardRequest: route.params?.openAddCard,
    quote: isGuest ? undefined : quote, onQuoteChanged: () => { void quoteQuery.refetch(); void availabilityQuery.refetch(); } });
  function choosePayment() {
    if (!accessToken) { useAuthStore.getState().exitGuestMode(); return; }
    payment.choosePayment();
  }
  // Admin paused all new orders. The server refuses them too.
  const checkoutPaused = !useFeatureFlags().checkout;
  const checkoutDisabled = checkoutPaused || deliveryInstructionsPending || !locationHydrated || !selectedAddress || addressesLoading || !payment.methodsReady || !quote || minimumShortfall > 0 || quoteBlocksCheckout(quoteQuery) || scheduleBlocked
    || availabilityQuery.isPlaceholderData || availabilityQuery.isError
    || !(availabilityQuery.data?.eligible || (closedButSchedulable && preorder));

  function addAddressAtLocation() {
    if (!accessToken) {
      navigation.navigate('LocationSearch', { fromGps: true });
      return;
    }
    navigation.navigate('LocationSearch', { fromGps: true, intent: 'address-book' });
  }
  // Missing: pick/confirm the pin, then fill the form. Incomplete: edit that
  // saved address at its own pin.
  function fixDeliveryAddress() {
    if (addressIssue === 'incomplete' && selectedAddress?.latitude != null && selectedAddress.longitude != null) {
      navigation.navigate('AddressForm', { latitude: selectedAddress.latitude, longitude: selectedAddress.longitude,
        addressLabel: selectedAddress.map_address ?? selectedAddress.line1, city: '', address: selectedAddress });
      return;
    }
    addAddressAtLocation();
  }

  function changeOrderRecipient() {
    if (!accessToken) { useAuthStore.getState().exitGuestMode(); return; }
    if (!selectedAddress || selectedAddress.latitude == null || selectedAddress.longitude == null) {
      fixDeliveryAddress();
      return;
    }
    navigation.navigate('AddressForm', { latitude: selectedAddress.latitude, longitude: selectedAddress.longitude,
      addressLabel: selectedAddress.map_address ?? selectedAddress.line1, city: '', address: selectedAddress });
  }
  async function handleSelectAddress(id: string) {
    setSelectingAddressId(id);
    try {
      await setDefaultAddress(id);
      const chosen = addresses?.find(address => address.id === id);
      const selectedPin = chosen ? await locationFromAddress(chosen) : null;
      if (selectedPin) {
        await useLocationStore.getState().setLocation(selectedPin).catch(() => {
            console.warn('[CartScreen] Could not persist the selected delivery pin.');
          });
      }
      await queryClient.invalidateQueries({ queryKey: ['addresses', customerId] });
      setAddressSheetVisible(false);

    } catch (err) {
      // Dev-only and id-free: release device logs must not carry address ids.
      if (__DEV__) console.error('[CartScreen] failed to set default address', err);
      Alert.alert('Could not select this address', err instanceof ApiError ? err.message : 'Please try again.');
    } finally {
      setSelectingAddressId(null);
    }
  }


  const orderingHoursClosed = useIsOutsideOperatingHours();
  const reopenLabel = useReopenLabel();
  // Delivery time, or why there is none, shown under "Your order".
  const eta = etaRange(deliveryWindow);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const deliveryLine = preorder ? translateUI("ui.7c639bc99b856904", {value1: isPreorderCart ? 'Pre-order' : schedule ? 'Scheduled' : 'Morning delivery', value2: preorder.label}, "{value1} · {value2}")
    : storeClosed ? translateUI('cart.delivery.storeClosed', undefined, 'Store closed')
    : orderingClosedIssue ? translateUI('cart.delivery.orderingUnavailable', undefined, 'Ordering unavailable')
    : schedule?.required ? translateUI("ui.schedule_header", undefined, "Choose a delivery time")
    : eta ? translateUI('cart.delivery.estimate', { value1: eta }, 'Delivery in {value1} mins')
    : translateUI('cart.delivery.unconfirmed', undefined, 'Delivery time will be confirmed');
  const header: CheckoutHeaderProps = {
    hasItems: items.length > 0, quote,
    // Closed right now: the sign shows even when the cart is booked for later (the slot stays in the chooser below).
    // Only the server's own reopening time is shown; a closed shop sends none.
    // A booked cart is checked as scheduled, so availability no longer says
    // "closed": the live ordering hours (delivery settings) cover that case.
    closed: storeClosed || orderingClosedIssue || orderingHoursClosed
      ? { reopensAt: reopeningTime(orderingClosedIssue?.message) ?? (orderingHoursClosed
        ? translateUI('ui.store_reopens_day_at', { value1: reopenLabel.day === 'today' ? translateUI('ui.today', undefined, 'today') : translateUI('ui.tomorrow', undefined, 'tomorrow'), value2: reopenLabel.time }, 'Opens {value1} at {value2}')
        : undefined) } : undefined,
    onBack: () => navigation.goBack(), onWishlist: () => navigation.navigate('Wishlist'),
  };

  return (
    <View className="flex-1" style={{ backgroundColor: CART_COLORS.page }}>
      {/* App.tsx sets a global dark-icon StatusBar, but a screen further
          back in the stack (e.g. HomeScreen) can leave it set to "light" —
          expo-status-bar's style is a single global native call, not scoped
          per screen, so it doesn't reset itself on navigation. This local
          override guarantees dark (visible) icons on Cart's header
          regardless of what the previous screen left it as. */}
      <StatusBar style="dark" />
      <CartTipSheet visible={tipSheetVisible && cartFocused && !!accessToken} onClose={() => setTipSheetVisible(false)} />
      {cartFocused && <CartOutOfStockNotice items={outOfStock.removedItems} onDismiss={outOfStock.dismiss} />}

      <View className="bg-white pt-safe">
        {items.length === 0 && <CheckoutHeader {...header} />}
      </View>

      {items.length === 0 ? (
        <View className="flex-1 items-center justify-center gap-1 px-10">
          <AppIcon icon={ShoppingBasket03Icon} size={40} color={`${colors.ink}`} />
          <Text className="text-center text-lg font-semibold text-ink">{emptyTitle}</Text>
          <Text className="text-center text-base text-ink/50">{emptySubtitle}</Text>
        </View>
      ) : (
        <>
          <CheckoutScrollLayout header={header}>
            {firstLoad ? <CheckoutSkeleton rows={items.length} /> : <>

            {(storeClosed || orderingClosedIssue) && !closedButSchedulable && <StoreClosedNotice reopeningMessage={orderingClosedIssue?.message} />}
            {!selectedAddress && <CartRecipientCard address={selectedAddress} disabled={!addressSettled || deliveryInstructionsPending} onChange={changeOrderRecipient} />}
            <View style={cartStyles.card}>
              <View className="flex-row items-center justify-between gap-3">
                <Text accessibilityRole="header" className="flex-1" style={cartStyles.title} testID="cart-delivery-line">{deliveryLine}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={translateUI('cart.basket.clear', undefined, 'Empty basket')}
                  onPress={clearCart} hitSlop={8} className="min-h-7 justify-center">
                  <Text style={cartStyles.link}>{translateUI('cart.basket.clear', undefined, 'Empty basket')}</Text>
                </Pressable>
              </View>
              <Text className="mt-0.5 text-[13.5px] font-medium" style={{ color: CART_COLORS.muted }}>
                {itemCount === 1 ? translateUI('cart.order.oneItem', undefined, '1 item in this order') : translateUI('cart.order.items', { value1: itemCount }, '{value1} items in this order')}
              </Text>
              {!preorder && !storeClosed && !schedule?.required && deliveryWindow.category && <Text className="text-[13px] font-semibold text-[#B45309]" testID="cart-delivery-window-note">
                {deliveryWindow.category === 'Meat' && deliveryWindow.min > estimatedMinutes
                  ? translateUI('cart.delivery.meatReason', { value1: formatWindow(deliveryWindow), value2: estimatedMinutes }, '{value1} instead of {value2} mins: your meat or fish is cut after you order.')
                  : <>{translateUI('ui.9c010729f282eb68', undefined, 'Includes ')}{deliveryWindow.category}{deliveryWindow.note ? `, ${deliveryWindow.note}` : ''} · {formatWindow(deliveryWindow)}</>}
              </Text>}
              {offerScheduling && schedule && (!storeClosed || closedButSchedulable) && <ScheduleChooser schedule={schedule} chosen={preorder} estimatedMinutes={estimatedMinutes} onChoose={setMorningSlot} nowClosed={closedButSchedulable} />}
              {offerScheduling && morning && !storeClosed && <MorningSlotChooser morning={morning} chosen={preorder} estimatedMinutes={estimatedMinutes} onChoose={setMorningSlot} />}
              {!offerScheduling && (closedButSchedulable || schedule?.required) && <ScheduleInPreorderNotice reason={closedButSchedulable ? 'closed' : 'slot-required'} />}

              {storeGroups.map((group, groupIndex) => (
                <View key={group.storeId}>
                  {/* Only shown once there's more than one store to tell
                      apart — a single-store cart (still the common case)
                      looks exactly like it always did, no group header
                      inserted for no reason. */}
                  {storeGroups.length > 1 && (
                    <View className="mb-2 flex-row items-center justify-between">
                      <Text className="text-[14.5px] font-semibold text-ink tracking-tight" numberOfLines={1}>
                        {translateUI("ui.e484a95dcc85865b", undefined, "From ")}{group.storeName ?? 'this store'}
                      </Text>
                      {quote && <RupeePrice amount={quote.items.filter((line) => line.store_id === group.storeId)
                        .reduce((sum, line) => sum + line.unit_price_at_order * line.quantity, 0).toFixed(2)} size={13.5} color="#101C1080" />}
                    </View>
                  )}

                  {group.items.map((item, index) => (
                    <View key={item.id}>
                      <CartItemRow item={item} availability={(line => line && !(closedButSchedulable && line.status === 'STORE_CLOSED') ? line : undefined)(
                        // A closed shop is fine for a cart booked for tomorrow.
                        availabilityLineFor(item, availabilityQuery.data?.lines))} />
                      {index < group.items.length - 1 && <View className="h-px" style={{ backgroundColor: CART_COLORS.line }} />}
                    </View>
                  ))}

                  {groupIndex < storeGroups.length - 1 && <View className="my-3 h-px border-t border-dashed border-gray-200" />}
                </View>
              ))}
            </View>

            <FreeDeliveryProgressCard itemTotal={quote?.bill.itemTotal ?? itemTotal} />
            <WelcomeOfferNotice welcome={quote?.welcome} couponCode={appliedPromo?.code} />
            <ForgotToAddSection cartItemIds={cartItemIds} />
            <PromoCodeCard itemTotal={quote?.bill.itemTotal ?? itemTotal} onSignIn={isGuest ? () => useAuthStore.getState().exitGuestMode() : undefined} onOpen={() => navigation.navigate('ApplyCoupon', { itemTotal: quote?.bill.itemTotal ?? itemTotal })} appliedPromo={appliedPromo} quotedDiscount={quote?.bill.discountAmount} replacedByWelcome={quote?.welcome?.applied === 'welcome'} />
            <RiderTipCard />
            {selectedAddress && <CartDeliveryInstructionsCard key={`${selectedAddress.id}:${selectedAddress.delivery_instructions ?? ''}`} address={selectedAddress}
              onPendingChange={setDeliveryInstructionsPending}
              onChangeRecipient={changeOrderRecipient} /> }
            <CartBillPreview welcomeHint={subtotal => welcomeBillHint({ welcome: quote?.welcome, offer: welcomeOffer, subtotal, signedIn: !isGuest, needsAddress: !selectedAddress && !addressesLoading })} onEditTip={accessToken ? () => setTipSheetVisible(true) : undefined} quote={quote} items={items} settings={feeSettings.data} tip={tipAmount}
              refreshing={isGuest ? guestEstimate.isFetching : quoteIsRepricing(quoteQuery, availabilityQuery)}
              onRetry={(isGuest ? guestEstimate.isError : quoteQuery.isError) ? () => { void (isGuest ? guestEstimate : quoteQuery).refetch(); } : undefined} />
            {checkoutPaused && (
              <Text accessibilityRole="alert" className="px-2 text-[13px] font-semibold text-[#B42318]">
                {translateUI('ui.checkout_paused', undefined, 'Ordering is paused for a short while. Your cart is saved. Please try again soon.')}
              </Text>
            )}
            {quote && !quoteQuery.isError && minimumShortfall > 0 && (
              <Text className="px-2 text-[13px] font-semibold text-[#B42318]">
                {translateUI("ui.c046526d47f069fe", {value1: quote.minimumOrder!.value, value2: minimumShortfall}, "Minimum order is ₹{value1}. Add items worth ₹{value2} more to place your order.")}
              </Text>
            )}
            {quote && !quoteQuery.isError && quote.items.some((line) => line.bulk) && (
              <Text className="px-2 text-[13px] font-semibold text-[#155dfc]">
                {translateUI("ui.c060ebba1b34322e", undefined, "This is a bulk order. The shop confirms it before preparing; if it can’t supply that much, the order is cancelled and any payment refunded.")}</Text>
            )}
            {availabilityQuery.data?.issues.filter(issue => issue.code !== 'PLATFORM_CLOSED').map((issue) => <Text key={issue.code} className="px-2 text-[13px] font-semibold text-[#B42318]">{issue.message}</Text>)}
            {availabilityQuery.isError && <Text className="px-2 text-[13px] text-[#B42318]">{translateUI("ui.26d4a994a46974c8", undefined, "Availability could not be refreshed. Your bill stays visible; please retry before checkout. ")}<Text onPress={() => { void availabilityQuery.refetch(); }} className="font-semibold">{translateUI("ui.942087cc2d41e013", undefined, "Retry")}</Text></Text>}
            {quote && quoteHasPriceChanges(items, quote) && (
              <Text className="px-2 text-[13px] text-[#996A16]">{translateUI("ui.c91d60ba83424c22", undefined, "Some pack prices or sizes have changed. You’ll be asked to confirm before ordering.")}</Text>
            )}
            <CancellationNoteCard />
            </>}
          </CheckoutScrollLayout>

          <CartCheckoutFooter
            address={<CartFooterAddress loading={addressesLoading || !locationHydrated} address={selectedAddress} location={location}
              incomplete={addressIssue === 'incomplete'} onComplete={fixDeliveryAddress} onAdd={addAddressAtLocation} onChange={() => setAddressSheetVisible(true)} />}
            paymentBar={isGuest ? <GuestCheckoutBar onProceed={() => useAuthStore.getState().exitGuestMode()} /> : (
              <CartPaymentBar total={payment.grandTotal} busy={payment.isPlacingOrder} loading={firstLoad || repricing}
                paymentMethod={payment.paymentMethod} upiApps={payment.upiApps} bankName={route.params?.selectedNetbankingBank?.name} onChangeMethod={choosePayment}
                storeClosed={!addressIssue && closedForCheckout && !closedButSchedulable} disabled={checkoutDisabled}
                addressPrompt={addressIssue === 'missing' ? translateUI('ui.cart_add_address', undefined, 'Add delivery address')
                  : addressIssue === 'incomplete' ? translateUI('ui.cart_complete_address', undefined, 'Complete delivery address') : undefined}
                onProceed={addressIssue ? fixDeliveryAddress : payment.paymentMethod ? () => { if (!checkoutDisabled) void payment.placeOrder(); } : choosePayment} />)}
          />

          {payment.receiptEmailForm}
          <CardFormSheet {...payment.cardSheet} />
          <AddressSelectSheet
            visible={addressSheetVisible}
            addresses={addresses ?? []}
            selectedId={selectedAddress?.id ?? null}
            selectingId={selectingAddressId}
            onClose={() => setAddressSheetVisible(false)}
            onSelect={handleSelectAddress}
            onEdit={address => {
              if (address.latitude == null || address.longitude == null) {
                setAddressSheetVisible(false);
                addAddressAtLocation();
                return;
              }
              setAddressSheetVisible(false);
              navigation.navigate('AddressForm', {
                latitude: address.latitude, longitude: address.longitude,
                addressLabel: address.map_address ?? address.line1, city: '', address,
              });
            }}
            onAddNew={() => {
              setAddressSheetVisible(false);
              addAddressAtLocation();
            }}
          />
        </>
      )}
    </View>
  );
}

// "Ordering is closed. We reopen at 7:00 AM IST." -> "Opens at 7:00 AM".
export function reopeningTime(message: string | undefined): string | undefined {
  const time = message?.match(/reopen at (.+?)\s*IST/i)?.[1];
  return time ? translateUI('ui.store_reopens_at', { value1: time }, 'Opens at {value1}') : undefined;
}
