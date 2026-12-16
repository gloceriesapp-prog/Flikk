import type { Product } from '../../products/types';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useIsFocused } from '@react-navigation/native';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { AppImage } from '../../../../components/AppImage';
import { IconlyChevronRight } from '../../../../components/icons/iconly';
import { APP_FONT } from '../../../../theme/fonts';
import { useLocationStore } from '../../../../store/useLocationStore';
import { useAuthStore } from '../../../../store/useAuthStore';
import { fetchCardPage, type GridCard } from '../api';
import { trackImpression } from '../analytics';
import { BentoProductRow } from './BentoProductRow';
import { BENTO_PALETTES } from './carouselLayout';

export interface BentoPanelContent { products: Product[]; isLoading: boolean; isError: boolean }
interface Props { content?: BentoPanelContent; card: GridCard; index: number; active: number; width: number; slot: string; heroId: string; onPress: () => void; onOverlayChange: (open: boolean) => void; duplicate?: boolean; load?: boolean }
export function BentoCarouselPanel({ card, index, active, width, slot, heroId, onPress, onOverlayChange, content, duplicate = false, load = Math.abs(active - index) <= 1 }: Props) {
  const focused = useIsFocused();
  const location = useLocationStore(state => state.location);
  const customerId = useAuthStore(state => state.customerId);
  const palette = BENTO_PALETTES[index % BENTO_PALETTES.length];
  const query = useQuery({
    queryKey: ['home', 'today-grid', 'carousel-products', card.id, location?.latitude, location?.longitude, customerId, slot, card.target],
    queryFn: ({ signal }) => fetchCardPage(card.id, signal), enabled: !content && focused && load,
    staleTime: 60_000, gcTime: 30 * 60_000, retry: 1,
  });
  const products = (content?.products ?? query.data?.products ?? []).slice(0, 3);
  const loading = content ? content.isLoading : query.isPending && !query.isError;
  useEffect(() => {
    if (!content && index === active && !duplicate) trackImpression({ cardId: card.id, slot, position: index, hero: heroId });
  }, [active, index, card.id, slot, heroId, duplicate, content]);
  return <View testID={`bento-panel-${card.id}`} accessibilityElementsHidden={duplicate || index !== active}
    importantForAccessibility={!duplicate && index === active ? 'auto' : 'no-hide-descendants'} style={[styles.panel, { width, backgroundColor: palette.background }]}>
    <Pressable disabled={content?.isLoading} onPress={onPress} accessibilityRole="button" accessibilityLabel={card.title} style={styles.header}>
      {card.imageUrl && <AppImage source={{ uri: card.imageUrl }} resizeMode="contain" style={styles.headerArt} />}
      <View style={styles.heading}>
        <Text numberOfLines={2} style={[styles.title, { color: palette.ink }]}>{card.title}</Text>
        <Text numberOfLines={1} style={[styles.tag, { color: palette.ink }]}>{card.tag}</Text>
      </View>
      <Text accessible={false} style={[styles.sparkle, { color: palette.ink }]}>✦</Text>
    </Pressable>
    <View style={styles.products}>
      {products.length > 0 ? products.map(product => <BentoProductRow key={product.id} product={product} onOverlayChange={onOverlayChange} />)
        : loading ? [0, 1, 2].map(i => <View key={i} testID="bento-row-skeleton" style={styles.skeleton} />)
        : <Pressable onPress={onPress} style={styles.fallback} accessibilityRole="button" accessibilityLabel={`Explore ${card.title}`}>
          {card.imageUrl && <AppImage source={{ uri: card.imageUrl }} resizeMode="contain" style={styles.fallbackImage} />}
          <Text style={[styles.fallbackTitle, { color: palette.ink }]}>Explore {card.title}</Text>
        </Pressable>}
    </View>
    <Pressable testID={`bento-more-${card.id}`} disabled={content?.isLoading} onPress={onPress} accessibilityRole="button" accessibilityLabel={`See all ${card.title} products`} accessibilityState={{ disabled: !!content?.isLoading }} hitSlop={4} style={({ pressed }) => [styles.more, pressed && styles.morePressed, content?.isLoading && styles.moreDisabled]}>
      <Text numberOfLines={1} style={styles.moreText}>See all products</Text><IconlyChevronRight size={16} color="#424946" />
    </Pressable>
  </View>;
}
const styles = StyleSheet.create({
  panel: { borderRadius: 20, padding: 8, gap: 6 },
  header: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 4 },
  headerArt: { width: 30, height: 36, transform: [{ rotate: '-9deg' }] },
  heading: { flex: 1, alignItems: 'center', gap: 3 },
  title: { fontFamily: APP_FONT.bold, fontSize: 18, lineHeight: 20, textAlign: 'center' },
  tag: { fontFamily: APP_FONT.semibold, fontSize: 11, textAlign: 'center' },
  sparkle: { fontSize: 25, opacity: 0.45, alignSelf: 'flex-start', marginTop: 12 },
  products: { minHeight: 242, gap: 10 },
  skeleton: { height: 74, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.6)' },
  fallback: { flex: 1, minHeight: 242, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center', padding: 16, gap: 14 },
  fallbackImage: { width: '100%', height: 160 },
  fallbackTitle: { fontFamily: APP_FONT.semibold, fontSize: 16, textAlign: 'center' },
  more: { minHeight: 36, marginHorizontal: 2, marginTop: 2, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(16,28,16,0.06)', backgroundColor: '#FFFFFF', flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  morePressed: { backgroundColor: '#F0F3F2' },
  moreDisabled: { opacity: 0.55 },
  moreText: { flexShrink: 1, fontFamily: APP_FONT.semibold, fontSize: 13, lineHeight: 18, color: '#424946' },
});
