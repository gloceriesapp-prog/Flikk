import { memo } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppImage } from '../../../components/AppImage';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import { CATEGORY_CARD, categoryCardSize } from './categoryCardLayout';
import { translateCopy, useLanguageRender } from '../../../features/language/translate';
import type { CategoryCardItem } from './categoryCards';

// "Brand in focus" card: the picture fills the tile and a white tab hangs from
// the top edge with the brand's logo, or its name. A cover image fills the tile;
// a cut-out stands on the card's colour.
export const CategoryCard = memo(function CategoryCard({
  item,
  onPress,
}: {
  item: CategoryCardItem;
  onPress: (item: CategoryCardItem) => void;
}) {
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
        <View style={[styles.frame, pressed && styles.pressed]}>
          <View style={styles.face}>
            <LinearGradient colors={[item.bgFrom, item.bgTo]} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={StyleSheet.absoluteFill} />
            <AppImage source={{ uri: item.imageUrl }} contentFit={cover ? 'cover' : 'contain'} contentPosition={cover ? 'center' : 'bottom'}
              style={cover ? StyleSheet.absoluteFill : styles.photo} hintWidthDp={size.width} />
            {item.showOverlay ? (
              <View style={styles.tab}>
                {item.logoUrl ? (
                  <AppImage source={{ uri: item.logoUrl }} contentFit="contain" style={styles.logo} hintWidthDp={size.width} />
                ) : (
                  <Text numberOfLines={2} adjustsFontSizeToFit ellipsizeMode="tail" style={[styles.title, item.titleColor ? { color: item.titleColor } : null]}>{translateCopy(item.name)}</Text>
                )}
              </View>
            ) : null}
          </View>
        </View>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  pressed: { transform: [{ scale: 0.96 }] },
  frame: { flex: 1, borderRadius: CATEGORY_CARD.radius, borderWidth: 1.5, borderColor: '#E3E5E9', padding: CATEGORY_CARD.ringGap, backgroundColor: '#FFFFFF' },
  face: { flex: 1, borderRadius: CATEGORY_CARD.radius - CATEGORY_CARD.ringGap - 1.5, overflow: 'hidden' },
  tab: {
    position: 'absolute', top: 0, alignSelf: 'center', width: '82%', minHeight: 30, paddingHorizontal: 5, paddingVertical: 4,
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderBottomLeftRadius: 14, borderBottomRightRadius: 14, zIndex: 2,
  },
  logo: { width: '100%', height: 24 },
  title: { textAlign: 'center', fontFamily: APP_FONT.semibold, fontSize: 11.5, lineHeight: 13.5, color: '#101C10', includeFontPadding: false },
  photo: { position: 'absolute', left: 4, right: 4, bottom: 5, height: '64%' },
});
