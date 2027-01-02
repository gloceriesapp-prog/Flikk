/** @jsxImportSource react */
// Shared delivery/location header. Home and Store pin their search
// sheets separately; only Home includes quick categories.

import { useContext } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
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
import { SKY_SCENES } from '../header-sky/skyScenes';
import { useHeaderIsLight, useHomeHeaderThemeStore } from '../header-theme/homeHeaderTheme';
import { useHeaderColors } from '../header-theme/useHeaderColors';
import { TopHeaderScrollContext } from './topHeaderScroll';
import { HomeAppTiles } from '../app-tiles/HomeAppTiles';
import { APP_TILE } from '../app-tiles/appTiles';
import { useAppTileStore } from '../app-tiles/useAppTileStore';
import { LocationDistancePill } from '../components/LocationDistancePill';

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
  const sendPage = useAppTileStore(state => state.selected === 'send') && routeName === 'Home';
  const { top: topColor } = useHeaderColors();
  const lightHeader=useHeaderIsLight();
  // A dark sky takes white text up here, while the tabs on the pale fade stay black.
  const skyWhite = useHomeHeaderThemeStore(state => !!state.sky && SKY_SCENES[state.sky].whiteText) && routeName === 'Home';
  const headerStyle = { backgroundColor: videoBackground || sendPage ? 'transparent' : topColor };
  // The sky stays visible behind pinned tiles. Fade delivery details before
  // they can slide through the gaps between those transparent-backed cards.
  const deliveryStyle = useAnimatedStyle(() => ({ opacity: videoBackground ? 1 - Math.min(1, Math.max(0, publishedScroll?.value ?? 0) / 48) : 1 }));
  return (
    <Animated.View style={[styles.container, usesHomePalette || scrollWithPage ? headerStyle : undefined]}>
      {usesHomePalette && !scrollWithPage && <Animated.View testID="home-header-safe-area" style={[{ height: insets.top }, headerStyle]} />}
      <View style={usesHomePalette || scrollWithPage ? undefined : { paddingTop: insets.top }}>
        {!videoBackground && !sendPage && (usesHomePalette || scrollWithPage) && <HomeHeaderGradient />}
        {!usesHomePalette && !scrollWithPage && <HeaderBackgroundGradient colors={gradient.colors} />}
        {/* Paused for now: notice above the delivery estimate.
        <HomeHeaderNotice isClosed={isClosed} />
        */}
        {/* Section tiles across the top of Home's header. */}
        {routeName === 'Home' && <HomeAppTiles />}
        {!sendPage && <Animated.View style={[styles.delivery, deliveryStyle]}>
          <CollapsibleHeaderTop
            scrollY={scrollY}
            collapse={!scrollWithPage}
            light={!skyWhite && (videoBackground || lightHeader)}
            showWishlist={false}
            onChangeLocation={() => navigation.navigate('SelectLocation')}
            isClosed={isClosed}
          />
        </Animated.View>}
        {routeName === 'Home' && !sendPage && !isClosed && (
          <Animated.View style={deliveryStyle}>
            <LocationDistancePill onPress={() => navigation.navigate('SelectLocation')} />
          </Animated.View>
        )}
        {!scrollWithPage && <HomeSearchSheet scrollY={scrollY} tinted={usesHomePalette} />}
      </View>
    </Animated.View>
  );
}

// Paint the actual header surface, rather than a flattened absolute child.
// Android must invalidate the delivery row's background on every tint change.
const styles = StyleSheet.create({ container: { overflow: 'hidden' }, delivery: { paddingHorizontal: Platform.OS === 'android' ? 12 : APP_TILE.inset } });
