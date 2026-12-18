/** @jsxImportSource react */
// Shared delivery/location header. Home and Store pin their search
// sheets separately; only Home includes quick categories.

import { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AppStackParamList } from '../../../navigation/types';
import { useIsOutsideOperatingHours } from '../../../utils/useOperatingHours';
import { CollapsibleHeaderTop } from '../components/CollapsibleHeaderTop';
import { HeaderBackgroundGradient } from '../components/HeaderBackgroundGradient';
import { useActiveHeaderGradient } from '../data/useActiveHeaderGradient';
// import { HomeHeaderNotice } from '../components/HomeReveal';
import { HomeSearchSheet } from './HomeSearchSheet';
import { HomeHeaderGradient } from '../header-theme/HomeHeaderGradient';
import { useHeaderTint,useHeaderIsLight } from '../header-theme/homeHeaderTheme';
import { TopHeaderScrollContext } from './topHeaderScroll';
import { HomeAppTiles } from '../app-tiles/HomeAppTiles';
import { useAppTileStore } from '../app-tiles/useAppTileStore';

export function AppTopHeader({ scrollWithPage = false, videoBackground = false }: { scrollWithPage?: boolean; videoBackground?: boolean }) {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const insets = useSafeAreaInsets();
  const fallbackScroll = useSharedValue(0);
  const publishedScroll = useContext(TopHeaderScrollContext);
  const scrollY = scrollWithPage ? fallbackScroll : publishedScroll ?? fallbackScroll;
  const isClosed = useIsOutsideOperatingHours();
  const gradient = useActiveHeaderGradient('all', false);
  // Home and Store retain the same browsing palette without a mode toggle.
  const routeName = useRoute().name;
  const usesHomePalette = routeName === 'Home' || routeName === 'Store';
  // On Home the header wears the browsing colour (header-theme/); the
  // search sheet starts in it and whitens on scroll.
  const tint = useHeaderTint();
  const lightHeader=useHeaderIsLight();
  // The animated value owns the native background. A static transparent style
  // cannot override Reanimated's tint updates on the delivery/address band.
  const headerStyle = useAnimatedStyle(() => ({ backgroundColor: videoBackground ? 'transparent' : tint.value }));
  // Send is its own page: only the tile row stays in the header (its route
  // card shows the pickup address instead).
  const sendPage = useAppTileStore(state => state.selected === 'send') && routeName === 'Home';

  return (
    <Animated.View style={[styles.container, usesHomePalette || scrollWithPage ? headerStyle : undefined]}>
      {usesHomePalette && !scrollWithPage && <Animated.View testID="home-header-safe-area" style={[{ height: insets.top }, headerStyle]} />}
      <View style={usesHomePalette || scrollWithPage ? undefined : { paddingTop: insets.top }}>
        {!videoBackground && (usesHomePalette || scrollWithPage) && <HomeHeaderGradient />}
        {!usesHomePalette && !scrollWithPage && <HeaderBackgroundGradient colors={gradient.colors} />}
        {/* Paused for now: notice above the delivery estimate.
        <HomeHeaderNotice isClosed={isClosed} />
        */}
        {/* Section tiles across the top of Home's header. */}
        {routeName === 'Home' && <HomeAppTiles />}
        {!sendPage && <View style={styles.delivery}>
          <CollapsibleHeaderTop
            scrollY={scrollY}
            collapse={!scrollWithPage}
            light={lightHeader}
            showWishlist={false}
            onChangeLocation={() => navigation.navigate('SelectLocation')}
            isClosed={isClosed}
          />
        </View>}
        {!scrollWithPage && <HomeSearchSheet scrollY={scrollY} tinted={usesHomePalette} />}
      </View>
    </Animated.View>
  );
}

// Paint the actual header surface, rather than a flattened absolute child.
// Android must invalidate the delivery row's background on every tint change.
const styles = StyleSheet.create({ container: { overflow: 'hidden' }, delivery: { paddingHorizontal: 24 } });
