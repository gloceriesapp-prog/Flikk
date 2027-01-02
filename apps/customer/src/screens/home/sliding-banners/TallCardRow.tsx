import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { FRAME_FROM, FRAME_TO, type SlidingCard, type SlidingRow } from '../../../../../../packages/home-content/slidingBanners.js';
import { useLanguageRender } from '../../../features/language/translate';
import { CategoryCard } from '../category-cards/CategoryCard';
import { categoryCardSize } from '../category-cards/categoryCardLayout';
import { useOpenTarget } from '../category-cards/useOpenTarget';
import { TallCard, framedCardSize, tallCardSize } from './TallCard';

const TRACK = 36;

// A swipe-by-hand row of upright cards with a short scroll bar under it when
// there is more to see. Used by admin's rows and the built-in Meat cards.
export function CardScroller({ count, children, testID, framed = false }: { count: number; children: ReactNode; testID: string; framed?: boolean }) {
  const { width: screen } = useWindowDimensions();
  const { width, inset, gap } = (framed ? framedCardSize : tallCardSize)(screen);
  const content = inset * 2 + count * width + Math.max(0, count - 1) * gap;
  const overflow = content - screen;
  const thumb = Math.max(12, (TRACK * screen) / content);
  const [progress, setProgress] = useState(0);

  return <View testID={testID} style={styles.root}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: inset, gap }} scrollEventThrottle={32}
      onScroll={(event) => overflow > 0 && setProgress(Math.min(1, Math.max(0, event.nativeEvent.contentOffset.x / overflow)))}>
      {children}
    </ScrollView>
    {!framed && overflow > 0 && <View testID="card-row-scrollbar" style={styles.track} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.thumb, { width: thumb, transform: [{ translateX: progress * (TRACK - thumb) }] }]} />
    </View>}
  </View>;
}

export function TallCardRow({ row }: { row: SlidingRow }) {
  useLanguageRender();
  const { width: screen } = useWindowDimensions();
  const framed = row.frame === true;
  const { width, height } = (framed ? framedCardSize : tallCardSize)(screen);
  const frame = framed ? [row.frameFrom ?? FRAME_FROM, row.frameTo ?? FRAME_TO] as const : undefined;
  const { open, canOpen } = useOpenTarget();
  const press = (card: SlidingCard) => {
    const target = { targetType: card.targetType, targetId: card.targetId, targetParentId: card.targetParentId, label: card.title };
    if (canOpen(target)) open(target);
  };

  if (row.look === 'spotlight') {
    const spot = categoryCardSize(screen);
    return <View testID={`card-row-${row.id}`} style={styles.root}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spot.inset, gap: spot.gap }}>
        {row.cards.map((card, index) => <CategoryCard key={index} onPress={() => press(card)} item={{
          id: `${row.id}-${index}`, name: card.title, titleColor: card.titleColor, imageUrl: card.imageUrl || card.bgImageUrl || '', bgFrom: card.bgFrom, bgTo: card.bgTo,
          imageFit: card.imageUrl ? 'contain' : 'cover', showOverlay: Boolean(card.title),
          textTheme: 'light', targetType: card.targetType === 'meat_group' || card.targetType === 'fresh_group' ? 'search' : card.targetType, targetId: card.targetId, targetParentId: card.targetParentId, targetLabel: card.title,
        }} />)}
      </ScrollView>
    </View>;
  }

  return <CardScroller testID={`card-row-${row.id}`} count={row.cards.length} framed={framed}>
    {row.cards.map((card, index) => <TallCard key={index} card={card} width={width} height={height} frame={frame} onPress={() => press(card)} />)}
  </CardScroller>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#FFFFFF', paddingVertical: 12 },
  track: { alignSelf: 'center', marginTop: 12, width: TRACK, height: 4, borderRadius: 2, backgroundColor: '#E3E5E9', overflow: 'hidden' },
  thumb: { height: 4, borderRadius: 2, backgroundColor: '#374151' },
});
