import { ConsumerPolicyScreen } from '../features/customer-care/ConsumerPolicyScreen';
import { AboutGloceriesScreen } from '../screens/about/AboutGloceriesScreen';
import { useWarmPurchaseHistory } from '../screens/purchase/loading/useWarmPurchaseHistory';
import { AccountPrivacyScreen } from '../features/account-privacy/AccountPrivacyScreen';
import { NotificationsScreen } from '../features/notifications/NotificationsScreen';
import { SupportScreen } from '../features/customer-care/SupportScreen';
import { FaqScreen } from '../features/customer-care/FaqScreen';
import { RefundsScreen } from '../features/customer-care/RefundsScreen';
import { RefundDetailScreen } from '../features/customer-care/RefundDetailScreen';
import { CheckoutAttemptRecoveryScreen } from '../features/checkout-recovery/CheckoutAttemptRecoveryScreen';
import { PaymentRecoveryScreen } from '../features/checkout-recovery/PaymentRecoveryScreen';
import { useCheckoutRecovery } from '../features/checkout-recovery/useCheckoutRecovery';
// Authenticated stack. Bottom-tab structure (Home/Orders/Profile per
// specs/01-customer-app/README.md) lands when those screens are built.
//
// Entry point depends on whether a delivery location is already saved
// (useLocationStore, hydrated by RootNavigator before this ever mounts):
// no location -> LocationPermission flow first; location already set ->
// straight to Home. This is what stops a returning user from being asked
// for their location on every single app open.

import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AddressFormScreen } from '../screens/address/AddressFormScreen';
import { AddressListScreen } from '../screens/address/AddressListScreen';
import { CartScreen } from '../screens/cart/CartScreen';
import { ApplyCouponScreen } from '../screens/coupons/ApplyCouponScreen';
import { AllBrandsScreen } from '../screens/categories/AllBrandsScreen';
import { BrandProductsScreen } from '../screens/categories/BrandProductsScreen';
import { CategoriesScreen } from '../screens/categories/CategoriesScreen';
import { CategoryDetailScreen } from '../screens/category-detail/CategoryDetailScreen';
import { MeatGroupScreen } from '../screens/home/meat/MeatGroupScreen';
import { FreshGroupScreen } from '../screens/home/fresh/FreshGroupScreen';
import { BreakfastEssentialsScreen } from '../screens/home/groceries/breakfast-essentials/BreakfastEssentialsScreen';
import { KitchenEssentialsScreen } from '../screens/home/groceries/kitchen-essentials/KitchenEssentialsScreen';
import { FestivalCollectionScreen } from '../screens/home/festival/collections/FestivalCollectionScreen';
import { SnacksAndDrinksScreen } from '../screens/home/groceries/snacks-and-drinks/SnacksAndDrinksScreen';
import { LocalBrandScreen } from '../screens/home/groceries/local-brands/LocalBrandScreen';
import { FreshCategoryScreen } from '../screens/home/fresh/shop-fresh/FreshCategoryScreen';
import { EverydayVegetablesScreen } from '../screens/home/fresh/everyday-vegetables/EverydayVegetablesScreen';
import { FruitFavouritesScreen } from '../screens/home/fresh/fruit-favourites/FruitFavouritesScreen';
import { HomeGrownProduceScreen } from '../screens/home/fresh/home-grown-nearby/HomeGrownProduceScreen';
import { RegionalCategoryScreen } from '../screens/home/regional/shop-by-category/RegionalCategoryScreen';
import { CoconutOilScreen } from '../screens/home/regional/coconut-oil/CoconutOilScreen';
import { SendDeliveryDetailsScreen } from '../screens/send/SendDeliveryDetailsScreen';
import { SendCheckoutScreen } from '../screens/send/SendCheckoutScreen';
import { PaymentMethodScreen } from '../screens/payment-method/PaymentMethodScreen';
import { HomeScreen } from '../screens/home/HomeScreen';
import { HomeCategoryScreen } from '../screens/home/category-page/HomeCategoryScreen';
import { TodayCardScreen } from '../screens/home/today-grid/card-page/TodayCardScreen';
import { HomeContentCollectionScreen } from '../screens/home/content/HomeContentCollectionScreen';
import { HomeSectionCollectionScreen } from '../screens/home/sections/HomeSectionCollectionScreen';
import { LocationPermissionScreen } from '../screens/location/LocationPermissionScreen';
import { LocationSearchScreen } from '../screens/location/LocationSearchScreen';
import { SelectLocationScreen } from '../screens/location/SelectLocationScreen';
import { PaymentProcessingScreen } from '../screens/payment-processing/PaymentProcessingScreen';
import { AddCardScreen } from '../screens/add-card/AddCardScreen';
import { PaymentStatusScreen } from '../screens/payment-status/PaymentStatusScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { PurchaseScreen } from '../screens/purchase/PurchaseScreen';
import { ReorderScreen } from '../screens/reorder/ReorderScreen';
import { PreOrderScreen } from '../screens/pre-order/PreOrderScreen';
import { DealZoneScreen } from '../screens/deal-zone/DealZoneScreen';
import { OrderPlacedScreen } from '../screens/order-placed/OrderPlacedScreen';
import { ReferralScreen } from '../screens/referral/ReferralScreen';
import { SearchScreen } from '../screens/search/SearchScreen';
import { StoreDetailScreen } from '../screens/store-detail/StoreDetailScreen';
import { StoreListScreen } from '../screens/store-list/StoreListScreen';
import { TrackOrderScreen } from '../screens/track-order/TrackOrderScreen';
import { OrderSummaryScreen } from '../screens/order-summary/OrderSummaryScreen';
import { WishlistScreen } from '../screens/wishlist/WishlistScreen';
import { useLocationStore } from '../store/useLocationStore';
import type { AppStackParamList } from './types';
import { HomeNavigationShell } from './home/HomeNavigationShell';
import { OrderRatingScreen } from '../features/order-rating/screens/OrderRatingScreen';
import { PaymentProcessingPreviewScreen } from '../screens/payment-processing/PaymentProcessingPreviewScreen';
import { TrackOrderPreviewScreen } from '../screens/track-order/TrackOrderPreviewScreen';
import { addressSheetUnderlayIndex } from './home/addressSheetUnderlay';
import { screenBoundary } from '../components/ErrorBoundary';

// Dev only, while Track Order is being redesigned: open the app on its
// preview. Set back to false (or delete) when the UI work is done.
const DEV_START_ON_TRACK_PREVIEW = __DEV__ && false;

const Stack = createNativeStackNavigator<AppStackParamList>();

export function AppNavigator() {
  useCheckoutRecovery();
  useWarmPurchaseHistory();
  const hasLocation = useLocationStore((s) => s.location !== null);

  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false }}
      layout={({ children, state, descriptors }) => {
        const route = state.routes[addressSheetUnderlayIndex(state.routes, state.index)];
        return <HomeNavigationShell route={route} navigation={descriptors[route.key].navigation}>{children}</HomeNavigationShell>;
      }}
      // One boundary per screen: a render error swaps only that screen for
      // ErrorFallback ("Try again" remounts it, Back still works), instead of
      // App.tsx's top-level boundary taking the whole app down with it.
      screenLayout={screenBoundary}
      // Real entry logic: no saved location -> LocationPermission flow
      // first; location already set -> straight to Home. Home.tsx's own
      // isServiceable check branches to UnavailableZoneScreen inline from
      // there (not a separate route to land on).
      initialRouteName={DEV_START_ON_TRACK_PREVIEW ? 'TrackOrderPreview' : hasLocation ? 'Home' : 'LocationPermission'}
    >
      <Stack.Screen name="LocationPermission" component={LocationPermissionScreen} />
      <Stack.Screen name="HomeContentCollection" component={HomeContentCollectionScreen} />
      <Stack.Screen name="HomeSectionCollection" component={HomeSectionCollectionScreen} />
      <Stack.Screen name="SendDeliveryDetails" component={SendDeliveryDetailsScreen} />
      <Stack.Screen name="SendCheckout" component={SendCheckoutScreen} />
      <Stack.Screen name="SelectLocation" component={SelectLocationScreen} options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
      <Stack.Screen name="LocationSearch" component={LocationSearchScreen} options={{ presentation: 'fullScreenModal', animation: 'none', headerShown: false, contentStyle: { backgroundColor: '#F4F5F7', borderRadius: 0 } }} />
      {/* animation: 'none' on these four — they're the bottom nav's own tabs
          (Home/Purchase/Categories/Store), each rendering its own
          <BottomNavBar/> at the identical screen position/style. Left on
          native-stack's default slide, switching tabs looked (and the pill
          itself visibly slid) like drilling into a detail screen — a tab
          switch should feel instant, with the nav bar reading as fixed
          chrome, not part of what's animating. Real drill-down screens
          (StoreDetail, Checkout, etc. below) keep the default slide — that
          motion is correct there, it's specifically these four siblings
          where it read as wrong. */}
      <Stack.Screen name="Home" component={HomeScreen} options={{ animation: 'none' }} />
      <Stack.Screen name="HomeCategory" component={HomeCategoryScreen} />
      <Stack.Screen name="TodayCard" component={TodayCardScreen} />
      <Stack.Screen name="Categories" component={CategoriesScreen} options={{ animation: 'none' }} />
      <Stack.Screen name="BrandProducts" component={BrandProductsScreen} />
      <Stack.Screen name="AllBrands" component={AllBrandsScreen} />
      <Stack.Screen name="Search" component={SearchScreen} />
      <Stack.Screen name="Store" component={StoreListScreen} options={{ animation: 'none' }} />
      <Stack.Screen name="Purchase" component={PurchaseScreen} options={{ animation: 'none' }} />
      <Stack.Screen name="Reorder" component={ReorderScreen} options={{ animation: 'none' }} />
      <Stack.Screen name="RefundPolicy" component={ConsumerPolicyScreen} />
      <Stack.Screen name="PreOrder" component={PreOrderScreen} />
      <Stack.Screen name="DealZone" component={DealZoneScreen} options={{ animation: 'none' }} />
      <Stack.Screen name="Profile" component={ProfileScreen} />
      {__DEV__ && <Stack.Screen name="OrderRating" component={OrderRatingScreen} />}
      {__DEV__ && <Stack.Screen name="PaymentProcessingPreview" component={PaymentProcessingPreviewScreen} options={{ gestureEnabled: false }} />}
      {__DEV__ && <Stack.Screen name="TrackOrderPreview" component={TrackOrderPreviewScreen} />}
      <Stack.Screen name="CategoryDetail" component={CategoryDetailScreen} />
      <Stack.Screen name="MeatGroup" component={MeatGroupScreen} />
      <Stack.Screen name="FreshGroup" component={FreshGroupScreen} />
      <Stack.Screen name="BreakfastEssentials" component={BreakfastEssentialsScreen} />
      <Stack.Screen name="KitchenEssentials" component={KitchenEssentialsScreen} />
      <Stack.Screen name="FestivalCollection" component={FestivalCollectionScreen} />
      <Stack.Screen name="SnacksAndDrinks" component={SnacksAndDrinksScreen} />
      <Stack.Screen name="LocalPantryBrand" component={LocalBrandScreen} />
      <Stack.Screen name="FreshCategory" component={FreshCategoryScreen} />
      <Stack.Screen name="EverydayVegetables" component={EverydayVegetablesScreen} />
      <Stack.Screen name="FruitFavourites" component={FruitFavouritesScreen} />
      <Stack.Screen name="HomeGrownProduce" component={HomeGrownProduceScreen} />
      <Stack.Screen name="RegionalCategory" component={RegionalCategoryScreen} />
      <Stack.Screen name="CoconutOilCollection" component={CoconutOilScreen} />
      <Stack.Screen name="StoreDetail" component={StoreDetailScreen} />
      <Stack.Screen name="Cart" component={CartScreen} />
      <Stack.Screen name="ApplyCoupon" component={ApplyCouponScreen} />
      <Stack.Screen name="PaymentMethod" component={PaymentMethodScreen} />
      <Stack.Screen name="AddressList" component={AddressListScreen} />
      <Stack.Screen name="AddressForm" component={AddressFormScreen} options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
      <Stack.Screen name="CheckoutAttemptRecovery" component={CheckoutAttemptRecoveryScreen} />
      <Stack.Screen name="PaymentRecovery" component={PaymentRecoveryScreen} />
      <Stack.Screen name="PaymentStatus" component={PaymentStatusScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="PaymentProcessing" component={PaymentProcessingScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="AddCard" component={AddCardScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="OrderPlaced" component={OrderPlacedScreen} options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="TrackOrder" component={TrackOrderScreen} />
      <Stack.Screen name="OrderSummary" component={OrderSummaryScreen} />
      <Stack.Screen name="Support" component={SupportScreen} />
      <Stack.Screen name="AboutGloceries" component={AboutGloceriesScreen} />
      <Stack.Screen name="Faq" component={FaqScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="MyRefunds" component={RefundsScreen} />
      <Stack.Screen name="RefundDetail" component={RefundDetailScreen} />
      <Stack.Screen name="Wishlist" component={WishlistScreen} />
      <Stack.Screen name="Referral" component={ReferralScreen} />
      <Stack.Screen name="AccountPrivacy" component={AccountPrivacyScreen} />
    </Stack.Navigator>
  );
}
