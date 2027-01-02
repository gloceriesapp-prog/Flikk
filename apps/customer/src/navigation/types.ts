import type { ApiAddress } from '../api/addresses';
// Central param-list definitions — one place to see every screen and what it needs.

import type { Product } from '../screens/home/products/types';
import type { StoreTile } from '../screens/home/components/StoreTileCard';
import type { CartItem } from '../store/useCartStore';
import type { PaymentMethod } from '../payments/paymentMethod';
import type { FestivalCollectionKey } from '../screens/home/festival/collections/useFestivalCollection';

export type AuthStackParamList = {
  Login: undefined;
  OtpVerification: { phone: string };
};

export type AppStackParamList = {
  // Explicit local design route: structured rider/item feedback has no API yet.
  OrderRating: { previewOnly: true };
  PaymentProcessingPreview: undefined;
  TrackOrderPreview: undefined;
  // One-time (per session, until a saved location exists) flow between login
  // and Home — see src/screens/location/README.md for the full sequence.
  LocationPermission: undefined;
  // Reached from Home's own "Delivering to" header tap — the intermediate
  // "search / use current location / add new address / saved / recently
  // searched" picker that used to skip straight to the map (LocationSearch)
  // with no way to reuse a saved address or a past search. Every row here
  // still ends up at LocationSearch, just pre-filled instead of starting
  // from the default zone center.
  SendDeliveryDetails: undefined;
  SendCheckout: undefined;
  SelectLocation: { sendSelection: import('../features/send-route/store').SendSelection } | undefined;
  // Single screen now — search bar + live map + confirm sheet all in one
  // (LocationSearchScreen.tsx), no separate MapConfirm page to navigate to.
  // latitude/longitude/addressLabel/city are an optional starting point
  // (LocationPermissionScreen passes real GPS coords straight in so the map
  // opens already centered there); omitted means the map opens on the
  // default zone center and waits for a search or the on-map "current
  // location" pill instead. intent: 'address-book' makes "Confirm location"
  // push to AddressForm (a real saved address) instead of its default
  // behavior (set useLocationStore's browsing location and reset to Home).
  LocationSearch:
    // fromGps: the coordinates are the device's own GPS position, so the
    // pin keeps following the live blue dot as the fix sharpens.
    | { latitude?: number; longitude?: number; addressLabel?: string; city?: string; intent?: 'address-book'; fromGps?: boolean; skipPermissionPrompt?: boolean; returnToAddressForm?: boolean; editingAddress?: ApiAddress; selectedAddressId?: string; sendSelection?: import('../features/send-route/store').SendSelection }
    | undefined;
  // Real map pin + reverse-geocoded starting text for a new saved address
  // — reached only via LocationSearch's own intent='address-book' branch,
  // never directly. AddressFormScreen.tsx collects the rest (recipient
  // name/phone, landmark, label, delivery instructions) and POSTs the real
  // address (backend/src/routes/addresses.ts).
  // `address` set = edit that saved address (AddressList's Edit) instead of creating one.
  AddressForm: { latitude: number; longitude: number; addressLabel: string; city: string; address?: ApiAddress; sendSelection?: import('../features/send-route/store').SendSelection };
  // The real address book — list of saved addresses (GET /addresses) with
  // a tap-to-select and a "+ Add new address" entry point into the flow
  // above. Reached from Checkout's own "Change" affordance.
  AddressList: undefined;
  Home: undefined;
  HomeCategory: { tabId: string };
  // A Today grid card's own page (screens/home/today-grid/card-page).
  TodayCard: { card: import('../screens/home/today-grid/card-page/cardProducts').CardPageInfo };
  HomeContentCollection: { tabKey: import('../screens/home/content/contracts').HomeContentKey; sectionId: string; itemId?: string };
  HomeSectionCollection: { title: string } & (
    | { products: Product[]; showDiscountBadge?: boolean }
    | { stores: StoreTile[] }
  );
  Categories: undefined;
  Search: { storeId: string; storeName?: string } | undefined;
  Store: undefined;
  Purchase: undefined;
  Reorder: undefined;
  PreOrder: undefined;
  DealZone: undefined;
  RefundPolicy: undefined;
  Profile: undefined;
  AllBrands: undefined;
  BrandProducts: { brand: import('../api/brands').PopularBrand };
  CategoryDetail: { categoryId: string; label: string; subcategoryId?: string };
  MeatGroup: { group: import('../screens/home/meat/meatGroups').MeatGroupKey };
  FreshGroup: { group: import('../screens/home/fresh/freshGroups').FreshGroupKey };
  BreakfastEssentials: undefined;
  KitchenEssentials: undefined;
  FestivalCollection: { collection: FestivalCollectionKey };
  SnacksAndDrinks: undefined;
  LocalPantryBrand: { brandId: string };
  FreshCategory: { categoryId: string };
  EverydayVegetables: undefined;
  FruitFavourites: undefined;
  HomeGrownProduce: undefined;
  RegionalCategory: { categoryId: string };
  CoconutOilCollection: undefined;
  StoreDetail: { storeId: string; storeName: string };
  // openAddCard: a fresh value opens the Add New Card form over the cart.
  Cart: { selectedWallet?: import('../payments/paymentMethod').WalletSelection; selectedNetbankingBank?: import('../api/payments').NetbankingBank; selectedPaymentMethod?: PaymentMethod; openAddCard?: number } | undefined;
  ApplyCoupon: { itemTotal: number };
  PaymentMethod: { selectedNetbankingBank?: import('../api/payments').NetbankingBank; selectedMethod: PaymentMethod | null; selectedAddressId?: string;
    // Current cart total (checkout only); order confirmation stays on Cart.
    amount?: number; source?: 'profile' | 'send'; sendRevision?: number; recoveryTarget?: import('../api/payments').PaymentTarget };
  CheckoutAttemptRecovery: undefined;
  PaymentRecovery: { target: import('../api/payments').PaymentTarget };
  PaymentStatus: { amount: number };
  // Native SDK success still waits for server-confirmed capture. Navigation
  // carries the first receipt snapshot; restart recovery reads backend state.
  PaymentProcessing: {
    target: { orderId: string } | { tripId: string };
    appName: string;
    paymentMethod: PaymentMethod;
    amount: number;
    order?: {
      orderId: string;
      orderNumber: string;
      placedAt: string;
      avgPrepMinutes: number | null;
      estimatedDeliveryMinutes?: number | null;
      estimatedDeliveryAt?: string | null;
    };
    items?: CartItem[];
    deliveryAddress?: string;
    isTrip?: boolean;
    expiresAt?: string;
    upiIntent?: import('../api/payments').RazorpayUpiIntent;
    iosUpiOrder?: import('../api/payments').RazorpayOrder;
    recovered?: boolean;
  };
  // Our own card form for an already-reserved order. Card values never go in
  // these params: they live only in the screen's local state. On success it
  // hands over to PaymentProcessing, which waits for server-confirmed payment.
  AddCard: Omit<AppStackParamList['PaymentProcessing'], 'appName' | 'upiIntent' | 'iosUpiOrder'> & {
    cardOrder: import('../api/payments').RazorpayOrder;
    // The previous attempt's outcome (no card data): shows retry guidance.
    failure?: import('../payments/card/AddCardForm').CardFailure;
  };
  // Shown once checkout succeeds (OrderPlacedScreen), then replaced by
  // TrackOrder. orderId is the real orders.id, or trips.id when isTrip;
  // orderNumber is the human-facing "GLO-…" the partner app shows too.
  // paid: an online payment is confirmed (cash on delivery is false).
  // preorderLabel: the booked day and slot for a pre-order.
  OrderPlaced: {
    orderId: string;
    orderNumber: string;
    amount: number;
    paymentMethodLabel: string;
    paid: boolean;
    isTrip?: boolean;
    estimatedDeliveryMinutes?: number | null;
    estimatedDeliveryAt?: string | null;
    preorderLabel?: string | null;
  };
  TrackOrder: { orderId: string; paymentMethodLabel: string; isTrip?: boolean };
  OrderSummary: { orderId: string; isTrip?: boolean };
  Support: {target?:import('../features/customer-care/supportEmail').SupportTarget;category?:import('../features/customer-care/supportEmail').IssueCategory} | undefined;
  Notifications: undefined;
  AboutGloceries: undefined;
  Faq: undefined;
  MyRefunds: undefined;
  RefundDetail: {kind:'order'|'trip';refundId:string};
  Wishlist: undefined;
  // Invite/referral tracking only — no credit/discount payout (backend's
  // routes/referrals.ts own note on why: that would be a loyalty/rewards
  // mechanic, explicitly out of scope until MVP validates).
  Referral: undefined;
  AccountPrivacy: undefined;
};
