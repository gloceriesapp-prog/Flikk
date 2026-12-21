import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { AppImage } from '../../../components/AppImage';
import { AppIcon } from '../../../components/AppIcon';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { CATEGORY_CARD } from './categoryCardLayout';
import type { CategoryCardItem } from './categoryCards';

// One category card: pastel gradient, name top-left, round arrow, and the
// category's product photo filling the lower part.
export const CategoryCard = memo(function CategoryCard({ item, tint, onPress }: {
  item: CategoryCardItem; tint: readonly [string, string]; onPress: (item: CategoryCardItem) => void;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={item.name} onPress={() => onPress(item)} style={styles.card}>
    <LinearGradient colors={tint} style={StyleSheet.absoluteFill} />
    <Text numberOfLines={2} style={styles.title}>{item.name}</Text>
    <View style={styles.arrow}><AppIcon icon={ArrowRight01Icon} size={12} color="#101C10" strokeWidth={2.4} /></View>
    <AppImage source={{ uri: item.imageUrl }} contentFit="contain" contentPosition="bottom" style={styles.photo} />
  </Pressable>;
});

const styles = StyleSheet.create({
  card: { width: CATEGORY_CARD.width, height: CATEGORY_CARD.height, borderRadius: CATEGORY_CARD.radius, overflow: 'hidden', padding: CATEGORY_CARD.padding },
  title: { color: '#101C10', fontSize: 13, lineHeight: 16, fontWeight: '700' },
  arrow: { marginTop: 6, width: CATEGORY_CARD.arrow, height: CATEGORY_CARD.arrow, borderRadius: CATEGORY_CARD.arrow / 2, backgroundColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center' },
  photo: { position: 'absolute', left: 6, right: 6, bottom: 4, height: '56%' },
});
