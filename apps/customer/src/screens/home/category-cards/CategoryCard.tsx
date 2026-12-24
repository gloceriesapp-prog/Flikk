import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { AppImage } from '../../../components/AppImage';
import { AppIcon } from '../../../components/AppIcon';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import { CATEGORY_CARD } from './categoryCardLayout';
import type { CategoryCardItem } from './categoryCards';

// Spotlight card matching the Noon reference (104×133pt): vertical gradient
// or full-bleed cover image, bold 2-line title top-left, translucent horizontal
// chevron pill, and bottom-anchored product cutout.
export const CategoryCard = memo(function CategoryCard({
  item,
  onPress,
}: {
  item: CategoryCardItem;
  onPress: (item: CategoryCardItem) => void;
}) {
  const isLightText = item.textTheme === 'light';
  const titleColor = isLightText ? '#FFFFFF' : '#101C10';
  const arrowBg = isLightText ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.58)';
  const arrowColor = isLightText ? '#FFFFFF' : '#101C10';

  return (
    <Pressable
      testID={`spotlight-card-${item.id}`}
      accessibilityRole="button"
      accessibilityLabel={item.name}
      onPress={() => onPress(item)}
      style={styles.card}
    >
      <LinearGradient
        colors={[item.bgFrom, item.bgTo]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {item.imageFit === 'cover' ? (
        <AppImage
          source={{ uri: item.imageUrl }}
          contentFit="cover"
          style={StyleSheet.absoluteFill}
          hintWidthDp={CATEGORY_CARD.width}
        />
      ) : null}

      {item.showOverlay ? (
        <View style={styles.overlay}>
          <Text numberOfLines={2} ellipsizeMode="tail" style={[styles.title, { color: titleColor }]}>
            {item.name}
          </Text>
          <View style={[styles.arrowPill, { backgroundColor: arrowBg }]}>
            <AppIcon icon={ArrowRight01Icon} size={11} color={arrowColor} strokeWidth={2.5} />
          </View>
        </View>
      ) : null}

      {item.imageFit !== 'cover' ? (
        <AppImage
          source={{ uri: item.imageUrl }}
          contentFit="contain"
          contentPosition="bottom"
          style={styles.photo}
          hintWidthDp={CATEGORY_CARD.width}
        />
      ) : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    width: CATEGORY_CARD.width,
    height: CATEGORY_CARD.height,
    borderRadius: CATEGORY_CARD.radius,
    borderCurve: 'continuous',
    overflow: 'hidden',
    position: 'relative',
  },
  overlay: {
    paddingHorizontal: CATEGORY_CARD.padding,
    paddingTop: CATEGORY_CARD.padding,
    zIndex: 2,
  },
  title: {
    fontFamily: APP_FONT.bold,
    fontSize: 13.5,
    lineHeight: 16,
    letterSpacing: -0.2,
    includeFontPadding: false,
  },
  arrowPill: {
    marginTop: 6,
    width: CATEGORY_CARD.arrowWidth,
    height: CATEGORY_CARD.arrowHeight,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: {
    position: 'absolute',
    left: 4,
    right: 4,
    bottom: 0,
    height: '62%',
    zIndex: 1,
  },
});
