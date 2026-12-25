import { useState, type ReactNode } from 'react';
import { Platform, View, type LayoutChangeEvent } from 'react-native';
import { NavigationContext, NavigationRouteContext, type NavigationProp, type RouteProp } from '@react-navigation/native';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CartBar } from '../../components/CartBar/CartBar';
import { useCartStore, selectCartTotalQuantity } from '../../store/useCartStore';
import { showStandaloneCart, STANDALONE_CART_CLEARANCE, usesFloatingCollectionCart } from './cartBarVisibility';
import { BottomNavBar } from '../../components/BottomNavBar/BottomNavBar';
import { DOCK_CLEARANCE, OrderDock } from '../../features/active-order-tracker';
import { DeliveryRatingPrompt } from '../../features/order-rating/DeliveryRatingPrompt';
import { useNearestStore } from '../../screens/home/useNearestStore';
import { useHomeLocationRefresh } from '../../location/useHomeLocationRefresh';
import type { AppStackParamList } from '../types';

import { HomeNavigationProgressContext } from './HomeNavigationProgressContext';
import { TopHeaderScrollContext } from '../../screens/home/top-header/topHeaderScroll';
import { HomeScrollingHeader } from '../../screens/home/top-header/HomeScrollingHeader';
import { HOME_TILE_STRIP, HomeHeaderHeightContext } from '../../screens/home/top-header/homeHeaderLayout';
import { useAppTileRow } from '../../screens/home/app-tiles/HomeAppTiles';
import { HomeHeaderThemeProvider } from '../../screens/home/header-theme/homeHeaderTheme';
import { HomeRevealSurface } from '../../screens/home/components/HomeReveal';
import { useHomeStartupCover } from '../../screens/home/loading/homeStartupCover';
import { HomeStartupSkeleton } from '../../screens/home/loading/HomeStartupSkeleton';

interface Props {
  children: ReactNode;
  route: RouteProp<AppStackParamList>;
  navigation: NavigationProp<AppStackParamList>;
}

// The bar lives outside native-stack's moving screen surface. Its instance,
// cart and scroll progress survive pushes/pops between Home and categories.
// "How was the delivery?" pop-up: hidden for now; flip to true to bring it back.
const DELIVERY_RATING_PROMPT_ON = false;

export function HomeNavigationShell({ children, route, navigation }: Props) {
  useHomeLocationRefresh(route.name === 'Home' || route.name === 'HomeCategory' || route.name === 'Store');
  const hidden = useSharedValue(0);
  const insets = useSafeAreaInsets();
  const cartQuantity = useCartStore(selectCartTotalQuantity);
  const [activeOrderHeight, setActiveOrderHeight] = useState(0);
  const [navigationBarHeight, setNavigationBarHeight] = useState(Platform.OS === 'android' ? 74 : 66);
  const { isServiceable } = useNearestStore();
  const showBar = isServiceable && (route.name === 'Home' || route.name === 'HomeCategory' || route.name === 'PreOrder' || route.name === 'Purchase' || route.name === 'DealZone');
  // Home and Store share one header instance, so a tab switch keeps it.
  const showHomeHeader = isServiceable && (route.name === 'Home' || route.name === 'Store');
  const [homeHeaderHeight, setHomeHeaderHeight] = useState(0);
  const measureHomeHeader = (event: LayoutChangeEvent) => {
    const height = Math.ceil(event.nativeEvent.layout.height);
    if (height > 0) setHomeHeaderHeight(previous => previous === height ? previous : height);
  };
  // Home's tiles fold into a pinned strip; its content starts below it and
  // reserves only the part of the header that scrolls away.
  // No switcher, no pinned strip: search then sits right under the status bar.
  const hasTiles = useAppTileRow().items.length > 0;
  const tileStrip = showHomeHeader && route.name === 'Home' && hasTiles ? HOME_TILE_STRIP : 0;
  const headerScroll = useSharedValue(0);
  const startupCovered = useHomeStartupCover(state => state.covered) && route.name === 'Home';
  const showCart = showStandaloneCart(route.name, showBar, cartQuantity);
  const reserveCartSpace = showCart && !usesFloatingCollectionCart(route.name);
  const canPromptForRating = route.name === 'Home' || route.name === 'HomeCategory' ||
    route.name === 'Purchase' || route.name === 'Reorder' || route.name === 'Categories' || route.name === 'Store';
  return (
    <HomeHeaderThemeProvider>
    <HomeNavigationProgressContext.Provider value={hidden}>
    <TopHeaderScrollContext.Provider value={headerScroll}>
      <View className="flex-1">
        <HomeRevealSurface>
        {showHomeHeader && <NavigationContext.Provider value={navigation}>
          <NavigationRouteContext.Provider value={route}>
            <HomeScrollingHeader top={insets.top} height={homeHeaderHeight} onLayout={measureHomeHeader} />
          </NavigationRouteContext.Provider>
        </NavigationContext.Provider>}
        {/* The space reserved under the content for the floating cart must be
            painted: unpainted, the root window colour (the blue splash colour)
            showed as a full-width blue strip behind the Cart pill. */}
        <HomeHeaderHeightContext.Provider value={Math.max(0, homeHeaderHeight - tileStrip)}>
          <View style={{ flex: 1, backgroundColor: '#FFFFFF', paddingTop: showHomeHeader ? insets.top + tileStrip : 0, paddingBottom: reserveCartSpace ? insets.bottom + STANDALONE_CART_CLEARANCE : 0 }}>{children}</View>
        </HomeHeaderHeightContext.Provider>
        </HomeRevealSurface>
        {showCart && (
          <NavigationContext.Provider value={navigation}>
            <NavigationRouteContext.Provider value={route}>
              <View pointerEvents="box-none" style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 8, alignItems: 'center', zIndex: 20 }}>
                <CartBar />
              </View>
            </NavigationRouteContext.Provider>
          </NavigationContext.Provider>
        )}
        <DeliveryRatingPrompt enabled={DELIVERY_RATING_PROMPT_ON && canPromptForRating} />
        <View pointerEvents={showBar ? 'box-none' : 'none'} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, display: showBar ? 'flex' : 'none' }}>
          <NavigationContext.Provider value={navigation}>
            <NavigationRouteContext.Provider value={route}>
              <BottomNavBar hidden={hidden} onBarHeightChange={setNavigationBarHeight} cartBottomOffset={activeOrderHeight > 0 ? activeOrderHeight + DOCK_CLEARANCE : 0} />
              {/* Floats just above the nav bar: live order card, then the
                  rate-delivery card once delivered. Only mounted where the
                  bar shows so its background poll doesn't run off-surface. */}
              {showBar && route.name !== 'Purchase' && <OrderDock navigationBarHeight={navigationBarHeight} onHeightChange={setActiveOrderHeight} />}
            </NavigationRouteContext.Provider>
          </NavigationContext.Provider>
        </View>
        {startupCovered && <HomeStartupSkeleton />}
      </View>
    </TopHeaderScrollContext.Provider>
    </HomeNavigationProgressContext.Provider>
    </HomeHeaderThemeProvider>
  );
}
