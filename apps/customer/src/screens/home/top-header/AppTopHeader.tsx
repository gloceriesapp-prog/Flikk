/** @jsxImportSource react */
// Shared mode and delivery/location header. Home and Store pin their search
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
import { HomeModeSwitch } from '../mode-switch/HomeModeSwitch';
import { useHeaderTint,useHeaderIsLight } from '../header-theme/homeHeaderTheme';
import { TopHeaderScrollContext } from './topHeaderScroll';

export function AppTopHeader({ scrollWithPage = false }: { scrollWithPage?: boolean }) {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const insets = useSafeAreaInsets();
  const fallbackScroll = useSharedValue(0);
  const publishedScroll = useContext(TopHeaderScrollContext);
  const scrollY = scrollWithPage ? fallbackScroll : publishedScroll ?? fallbackScroll;
  const isClosed = useIsOutsideOperatingHours();
  const gradient = useActiveHeaderGradient('all', false);
  // Both entry points use the same mode store, so selection stays in sync.
  const routeName = useRoute().name;
  const showModeSwitch = routeName === 'Home' || routeName === 'Store';
  // On Home the header wears the browsing colour (header-theme/); the
  // search sheet starts in it and whitens on scroll.
  const tint = useHeaderTint();
  const lightHeader=useHeaderIsLight();
  const headerStyle = useAnimatedStyle(() => ({ backgroundColor: tint.value }));

  return (
    <Animated.View style={[styles.container, showModeSwitch || scrollWithPage ? headerStyle : undefined]}>
      {showModeSwitch && <HomeModeSwitch scrollY={scrollY} includeSafeArea={!scrollWithPage} />}
      <View style={showModeSwitch || scrollWithPage ? undefined : { paddingTop: insets.top }}>
        {(showModeSwitch || scrollWithPage) && <HomeHeaderGradient />}
        {!showModeSwitch && !scrollWithPage && <HeaderBackgroundGradient colors={gradient.colors} />}
        {/* Paused for now: notice above the delivery estimate.
        <HomeHeaderNotice isClosed={isClosed} />
        */}
        <View style={styles.delivery}>
          <CollapsibleHeaderTop
            scrollY={scrollY}
            light={lightHeader}
            showWishlist={false}
            onChangeLocation={() => navigation.navigate('SelectLocation')}
            isClosed={isClosed}
          />
        </View>
        {!scrollWithPage && <HomeSearchSheet scrollY={scrollY} tinted={showModeSwitch} />}
      </View>
    </Animated.View>
  );
}

// Paint the actual header surface, rather than a flattened absolute child.
// Android must invalidate the delivery row's background on every tint change.
const styles = StyleSheet.create({ container: { overflow: 'hidden' }, delivery: { paddingHorizontal: 24 } });
