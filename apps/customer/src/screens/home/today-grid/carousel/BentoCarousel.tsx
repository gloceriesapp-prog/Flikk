import { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useBentoHeaderTint } from '../../header-theme/bentoHeaderTint';
import type { GridCard } from '../api';
import { BentoCarouselPanel, type BentoPanelContent } from './BentoCarouselPanel';
import { BENTO_PANEL_GAP, bentoCarouselMetrics, bentoLoopItems, bentoPalette } from './carouselLayout';
import { useBentoCarousel } from './useBentoCarousel';

export function BentoCarousel({ cards, content, slot, width, onTap }: {
  content?: Record<string, BentoPanelContent>;
  cards: GridCard[]; slot: string; width: number; onTap: (card: GridCard, position: number) => void;
}) {
  const { panelWidth, step, inset } = bentoCarouselMetrics(width);
  const { ref: scrollRef, active, setTouching, setOverlayOpen, settle, initialOffset } = useBentoCarousel(cards.length, step);
  const loop = bentoLoopItems(cards);
  // The Home header takes the centred card's pale tint.
  const setTint = useBentoHeaderTint(state => state.setColor);
  useEffect(() => { if (cards.length) setTint(bentoPalette(active).header); }, [active, cards.length, setTint]);
  const tint = bentoPalette(active).header;
  return <View testID="today-grid-carousel" style={styles.root}>
    {/* The header's tint carries on behind the cards, easing to white at the bottom. */}
    <LinearGradient pointerEvents="none" colors={[tint, tint, '#FFFFFF']} locations={[0, 0.72, 1]} style={StyleSheet.absoluteFill} />
    <ScrollView ref={scrollRef} contentOffset={{ x: initialOffset, y: 0 }} horizontal showsHorizontalScrollIndicator={false} snapToInterval={step}
      decelerationRate="fast" disableIntervalMomentum bounces={false}
      contentContainerStyle={{ paddingHorizontal: inset, gap: BENTO_PANEL_GAP, alignItems: 'stretch' }}
      onTouchStart={() => setTouching(true)} onTouchEnd={() => setTouching(false)} onTouchCancel={() => setTouching(false)}
      onScrollBeginDrag={() => setTouching(true)} onScrollEndDrag={() => setTouching(false)}
      onMomentumScrollEnd={event => settle(event.nativeEvent.contentOffset.x)}>
      {loop.map(({ item: card, index, duplicate }, physical) => <BentoCarouselPanel key={`${physical}:${card.id}`} card={card} content={content?.[card.id]} index={index} active={active}
        duplicate={duplicate} load={!duplicate && Math.min(Math.abs(active - index), cards.length - Math.abs(active - index)) <= 1}
        onOverlayChange={setOverlayOpen} width={panelWidth} slot={slot} heroId={cards[0]?.id ?? ''} onPress={() => onTap(card, index)} />)}
    </ScrollView>

  </View>;
}
const styles = StyleSheet.create({
  root: { backgroundColor: '#FFFFFF', paddingTop: 16, paddingBottom: 24 },
});
