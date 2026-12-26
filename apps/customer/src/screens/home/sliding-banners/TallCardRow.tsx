import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { SlidingCard, SlidingRow } from '../../../../../../packages/home-content/slidingBanners.js';
import { useLanguageRender } from '../../../features/language/translate';
import { useOpenTarget } from '../category-cards/useOpenTarget';
import { TallCard, tallCardSize } from './TallCard';

const TRACK = 36;

// A swipe-by-hand row of upright cards with a short scroll bar under it when
// there is more to see. Used by admin's rows and the built-in Meat cards.
export function CardScroller({ count, children, testID }: { count: number; children: ReactNode; testID: string }) {
  const { width: screen } = useWindowDimensions();
  const { width, inset, gap } = tallCardSize(screen);
  const content = inset * 2 + count * width + Math.max(0, count - 1) * gap;
  const overflow = content - screen;
  const thumb = Math.max(12, (TRACK * screen) / content);
  const [progress, setProgress] = useState(0);

  return <View testID={testID} style={styles.root}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: inset, gap }} scrollEventThrottle={32}
      onScroll={(event) => overflow > 0 && setProgress(Math.min(1, Math.max(0, event.nativeEvent.contentOffset.x / overflow)))}>
      {children}
    </ScrollView>
    {overflow > 0 && <View testID="card-row-scrollbar" style={styles.track} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.thumb, { width: thumb, transform: [{ translateX: progress * (TRACK - thumb) }] }]} />
    </View>}
  </View>;
}

export function TallCardRow({ row }: { row: SlidingRow }) {
  useLanguageRender();
  const { width: screen } = useWindowDimensions();
  const { width, height } = tallCardSize(screen);
  const { open, canOpen } = useOpenTarget();
  const press = (card: SlidingCard) => {
    const target = { targetType: card.targetType, targetId: card.targetId, targetParentId: card.targetParentId, label: card.title };
    if (canOpen(target)) open(target);
  };

  return <CardScroller testID={`card-row-${row.id}`} count={row.cards.length}>
    {row.cards.map((card, index) => <TallCard key={index} card={card} width={width} height={height} onPress={() => press(card)} />)}
  </CardScroller>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#FFFFFF', paddingVertical: 12 },
  track: { alignSelf: 'center', marginTop: 12, width: TRACK, height: 4, borderRadius: 2, backgroundColor: '#E3E5E9', overflow: 'hidden' },
  thumb: { height: 4, borderRadius: 2, backgroundColor: '#374151' },
});
