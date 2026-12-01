// Shared delivery/location header. Home pins the search sheet with its category
// tabs in the feed; Store retains the search sheet here in its original header.

import { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../navigation/types';
import { useIsOutsideOperatingHours } from '../../../utils/useOperatingHours';
import { CollapsibleHeaderTop } from '../components/CollapsibleHeaderTop';
import { HeaderBackgroundGradient } from '../components/HeaderBackgroundGradient';
import { useActiveHeaderGradient } from '../data/useActiveHeaderGradient';
// import { HomeHeaderNotice } from '../components/HomeReveal';
import { HomeSearchSheet } from './HomeSearchSheet';
import { HomeModeSwitch } from '../mode-switch/HomeModeSwitch';
import { useHeaderTint } from '../header-theme/homeHeaderTheme';
import { TopHeaderScrollContext } from './topHeaderScroll';

export function AppTopHeader({ scrollWithPage = false }: { scrollWithPage?: boolean }) {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const fallbackScroll = useSharedValue(0);
  const publishedScroll = useContext(TopHeaderScrollContext);
  const scrollY = scrollWithPage ? fallbackScroll : publishedScroll ?? fallbackScroll;
  const isClosed = useIsOutsideOperatingHours();
  const gradient = useActiveHeaderGradient('all', false);
  // The Gloceries / Udupi switch belongs to Home only, not Store.
  const showModeSwitch = useRoute().name === 'Home';
  // On Home the header wears the browsing colour (header-theme/); the
  // search sheet starts in it and whitens on scroll.
  const tint = useHeaderTint();
  const headerStyle = useAnimatedStyle(() => ({ backgroundColor: tint.value }));

  return (
    <View className="overflow-hidden">
      {showModeSwitch && <HomeModeSwitch scrollY={scrollY} includeSafeArea={!scrollWithPage} />}
      <View className={showModeSwitch ? undefined : 'pt-safe'}>
        {showModeSwitch
          ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, headerStyle]} />
          : <HeaderBackgroundGradient colors={gradient.colors} />}
        {/* Paused for now: notice above the delivery estimate.
        <HomeHeaderNotice isClosed={isClosed} />
        */}
        <View className="px-6">
          <CollapsibleHeaderTop
            scrollY={scrollY}
            onChangeLocation={() => navigation.navigate('SelectLocation')}
            isClosed={isClosed}
          />
        </View>
        {!scrollWithPage && <HomeSearchSheet scrollY={scrollY} tinted={showModeSwitch} />}
      </View>
    </View>
  );
}
