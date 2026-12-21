import { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LoopCarousel } from '../../../promo-carousel/LoopCarousel';
import type { CarouselShape } from '../../../promo-carousel/carouselLayout';
import { useHomeHeaderThemeStore } from '../../../header-theme/homeHeaderTheme';
import { useIsFocused } from '@react-navigation/native';
import { useAppTileStore } from '../../useAppTileStore';
import { PujaListCard } from './PujaListCard';
import { PujaPosterCard } from './PujaPosterCard';
import type { PujaCard } from './pujaCards';

// Tall cards, the next one peeking in at each side.
const PUJA_SHAPE: CarouselShape = { widthRatio: 0.72, aspect: 1.36, sideScale: 0.92 };

// The sliding cards at the top of Mallige & Puja. The Home header and the
// glow behind the cards take the centred card's pale tint.
export function PujaCarousel({ cards, tint, onTint }: { cards: PujaCard[]; tint: string; onTint: (color: string) => void }) {
  const setHeaderColor = useHomeHeaderThemeStore(state => state.setColor);
  const focused = useIsFocused();
  const activeIndex = useRef(0);
  const centre = useCallback((index: number) => {
    activeIndex.current = index;
    const color = cards[index]?.palette.header;
    if (!color) return;
    onTint(color);
    // Deferred content may still be mounted after another tile is picked.
    if (focused && useAppTileStore.getState().selected === 'puja') setHeaderColor(color);
  }, [cards, onTint, setHeaderColor, focused]);
  useEffect(() => { centre(activeIndex.current); }, [centre]);
  return <View style={styles.root}>
    <LinearGradient pointerEvents="none" colors={[tint, tint, '#FFFFFF']} locations={[0, 0.65, 1]} style={StyleSheet.absoluteFill} />
    <LoopCarousel items={cards} shape={PUJA_SHAPE} onActiveChange={centre}
      renderCard={(card, size) => card.kind === 'list' ? <PujaListCard card={card} {...size} /> : <PujaPosterCard card={card} {...size} />} />
  </View>;
}

const styles = StyleSheet.create({ root: { paddingTop: 14, paddingBottom: 20 } });
