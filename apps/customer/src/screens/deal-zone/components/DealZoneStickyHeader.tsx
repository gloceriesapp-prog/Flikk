import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { Search01Icon, Share08Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../components/AppIcon';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';

interface Props {
  scrollY: SharedValue<number>;
  topInset: number;
  collapseAt: number;
  alwaysVisible?: boolean;
  interactive: boolean;
  onShare: () => void;
  onSearch: () => void;
}

export const DEAL_ZONE_STICKY_BAR_HEIGHT = 48;

// Solid white top bar that takes over right as the hero exits underneath —
// tight fade band prevents ghosting over the hero wordmark, and no BlurView
// or GlassView so iOS never shows intermittent frosted halos.
export function DealZoneStickyHeader({
  scrollY,
  topInset,
  collapseAt,
  alwaysVisible = false,
  interactive,
  onShare,
  onSearch,
}: Props) {
  const animatedStyle = useAnimatedStyle(() => {
    if (alwaysVisible) return { opacity: 1 };
    const start = Math.max(0, collapseAt - 24);
    const opacity = interpolate(scrollY.value, [start, collapseAt], [0, 1], Extrapolation.CLAMP);
    return { opacity };
  });

  return (
    <Animated.View
      testID="deal-zone-sticky-header"
      pointerEvents={interactive ? 'box-none' : 'none'}
      accessibilityElementsHidden={!interactive}
      importantForAccessibility={interactive ? 'auto' : 'no-hide-descendants'}
      style={[
        styles.bar,
        { paddingTop: topInset, height: topInset + DEAL_ZONE_STICKY_BAR_HEIGHT },
        animatedStyle,
      ]}
    >
      <View style={styles.inner}>
        <Text style={styles.title}>Deal Zone</Text>
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Share Deal Zone"
            onPress={onShare}
            hitSlop={8}
            style={styles.actionBtn}
          >
            <AppIcon icon={Share08Icon} size={18} color="#101C10" strokeWidth={2} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Search products"
            onPress={onSearch}
            hitSlop={8}
            style={styles.actionBtn}
          >
            <AppIcon icon={Search01Icon} size={18} color="#101C10" strokeWidth={2} />
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E7EB',
  },
  inner: {
    height: DEAL_ZONE_STICKY_BAR_HEIGHT,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: APP_FONT.bold,
    fontSize: 18,
    lineHeight: 22,
    color: '#111827',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
