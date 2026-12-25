import { memo } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppImage } from '../../../components/AppImage';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import { CATEGORY_CARD, categoryCardSize } from './categoryCardLayout';
import { translateCopy, useLanguageRender } from '../../../features/language/translate';
import { twoLineTitle } from '../../../../../../packages/home-content/spotlightCards.js';
import type { CategoryCardItem } from './categoryCards';

// Spotlight "store" card: a warm gradient ring around a portrait tile with a
// centred title, the product standing on a soft glow and a corner shine. A
// cover image fills the tile (admin artwork with its own lettering).
export const CategoryCard = memo(function CategoryCard({
  item,
  onPress,
}: {
  item: CategoryCardItem;
  onPress: (item: CategoryCardItem) => void;
}) {
  const isLightText = item.textTheme === 'light';
  const cover = item.imageFit === 'cover';
  const size = categoryCardSize(useWindowDimensions().width);
  useLanguageRender();

  return (
    <Pressable
      testID={`spotlight-card-${item.id}`}
      accessibilityRole="button"
      accessibilityLabel={item.name}
      onPress={() => onPress(item)}
      // A function style is dropped by NativeWind, so press feedback is inside.
      style={{ width: size.width, height: size.height }}
    >
      {({ pressed }) => (
      <LinearGradient colors={CATEGORY_CARD.ringColors} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={[styles.ring, pressed && styles.pressed]}>
        <View style={styles.gap}>
          <View style={styles.face}>
            <LinearGradient
              colors={[item.bgFrom, item.bgTo]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            {cover ? (
              <AppImage source={{ uri: item.imageUrl }} contentFit="cover" style={StyleSheet.absoluteFill} hintWidthDp={size.width} />
            ) : <View style={styles.glow} />}
            <LinearGradient
              pointerEvents="none"
              colors={['rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0.6, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
            {item.showOverlay ? (
              <Text numberOfLines={2} adjustsFontSizeToFit ellipsizeMode="tail" style={[styles.title, { color: isLightText ? '#FFFFFF' : '#101C10' }]}>
                {twoLineTitle(translateCopy(item.name))}
              </Text>
            ) : null}
            {!cover ? (
              <AppImage source={{ uri: item.imageUrl }} contentFit="contain" contentPosition="bottom" style={styles.photo} hintWidthDp={size.width} />
            ) : null}
          </View>
        </View>
      </LinearGradient>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  pressed: { transform: [{ scale: 0.96 }] },
  ring: { flex: 1, borderRadius: CATEGORY_CARD.radius, padding: CATEGORY_CARD.ring },
  gap: { flex: 1, borderRadius: CATEGORY_CARD.radius - CATEGORY_CARD.ring, backgroundColor: '#FFFFFF', padding: CATEGORY_CARD.ringGap },
  face: { flex: 1, borderRadius: CATEGORY_CARD.radius - CATEGORY_CARD.ring - CATEGORY_CARD.ringGap, overflow: 'hidden' },
  title: {
    paddingHorizontal: CATEGORY_CARD.padding,
    paddingTop: CATEGORY_CARD.padding + 3,
    textAlign: 'center',
    fontFamily: APP_FONT.extrabold,
    fontSize: 14,
    lineHeight: 16,
    letterSpacing: -0.2,
    includeFontPadding: false,
    zIndex: 2,
  },
  glow: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: -16,
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  photo: { position: 'absolute', left: 6, right: 6, bottom: 5, height: '56%', zIndex: 1 },
});
