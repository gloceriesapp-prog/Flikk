// One product row with a two-way switch above it: Bestsellers (admin's "Most
// bought near you" list) and New in (the catalogue, newest first).
import { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInRight, ZoomIn, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { IconlyStars, IconlyTrendUp } from '../../../components/icons/iconly';
import { APP_FONT } from '../../../theme/fonts';
import { actionColors } from '../../../theme/tokens';
import { HomeProductCollectionButton } from '../components/HomeSectionButton';
import { useEverydayEssentials } from '../everyday-essentials/useEverydayEssentials';
import { ProductSection } from '../products/ProductSection';
import type { Product } from '../products/types';

const PREVIEW = 10, PADDING = 4, MAX_WIDTH = 320, INK = '#101C10', MUTED = '#5F6672';

type TabId = 'bestsellers' | 'new';

export function DiscoverSwitchSection({ bestsellers }: { bestsellers: Product[] }) {
  useLanguageRender();
  const { data: newest = [] } = useEverydayEssentials();
  const [picked, setPicked] = useState<TabId>('bestsellers');
  const width = Math.min(MAX_WIDTH, useWindowDimensions().width - 64);
  const tabs = [
    { id: 'bestsellers' as const, label: translateUI('discover.bestsellers', undefined, 'Bestsellers'), Icon: IconlyTrendUp, products: bestsellers },
    { id: 'new' as const, label: translateUI('discover.newIn', undefined, 'New in'), Icon: IconlyStars, products: newest },
  ].map(tab => ({ ...tab, products: tab.products.filter(product => product.isAvailable !== false) }))
    .filter(tab => tab.products.length);
  const index = Math.max(0, tabs.findIndex(tab => tab.id === picked));
  const step = (width - PADDING * 2) / Math.max(1, tabs.length);
  const position = useSharedValue(0);
  const highlight = useAnimatedStyle(() => ({ transform: [{ translateX: position.value }] }));
  const active = tabs[index];
  if (!active) return null;
  const preview = active.products.slice(0, PREVIEW);

  return (
    <View testID="home-discover-switch" className="bg-white" style={styles.root}>
      <View accessibilityRole="tablist" style={[styles.track, { width }]}>
        <Animated.View style={[styles.highlight, { width: step }, highlight]} />
        {tabs.map(({ id, label, Icon }, i) => {
          const selected = i === index;
          return (
            <Pressable key={id} testID={`discover-tab-${id}`} accessibilityRole="tab" accessibilityState={{ selected }} accessibilityLabel={label}
              style={styles.tab} onPress={() => { setPicked(id); position.set(withSpring(i * step, { damping: 18, stiffness: 220, mass: 0.7 })); }}>
              <Animated.View key={selected ? 'on' : 'off'} entering={selected ? ZoomIn.springify().damping(12) : undefined}>
                <Icon size={20} color={selected ? actionColors.fill : MUTED} />
              </Animated.View>
              <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.label, selected && styles.selected]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Animated.View key={active.id} entering={FadeInRight.duration(260)} style={styles.rail}>
        <ProductSection products={preview} layout="horizontal" showDiscountBadge />
      </Animated.View>
      <HomeProductCollectionButton label={translateUI('ui.bc9f6e64fddd13f2', { value1: active.label }, 'See all {value1}')}
        title={active.label} products={active.products} preview={preview} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingTop: 18, paddingBottom: 8 },
  track: { alignSelf: 'center', flexDirection: 'row', padding: PADDING, borderRadius: 999, backgroundColor: '#F0F1F4', marginBottom: 16 },
  highlight: { position: 'absolute', top: PADDING, bottom: PADDING, left: PADDING, borderRadius: 999, backgroundColor: '#FFFFFF', elevation: 3, shadowColor: INK, shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  // Above the highlight, which has its own elevation on Android.
  tab: { flex: 1, height: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, elevation: 4 },
  label: { fontFamily: APP_FONT.semibold, fontSize: 15, color: MUTED },
  selected: { fontFamily: APP_FONT.extrabold, color: INK },
  rail: { marginBottom: 4 },
});
