import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { SlidingCard, SlidingRow } from '../../../../../../packages/home-content/slidingBanners.js';
import { useLanguageRender } from '../../../features/language/translate';
import { useOpenTarget } from '../category-cards/useOpenTarget';
import { CarouselSlot } from './CarouselSlot';
import { TallCardRow } from './TallCardRow';
import { useLoopingCarousel } from './useLoopingCarousel';

export function SlidingBannerRow({ row }: { row: SlidingRow }) {
  return row.layout === 'tall' ? <TallCardRow row={row} /> : <WideBannerRow row={row} />;
}

// Endless row: the middle card is full size, its neighbours a little smaller.
// It moves on by itself and can be swiped one card at a time.
function WideBannerRow({ row }: { row: SlidingRow }) {
  useLanguageRender();
  const { width: screen } = useWindowDimensions();
  const width = Math.round(screen * 0.665);
  const height = Math.round(width * 0.694);
  const side = (screen - width) / 2;
  const { ref, slots, start, scrollX, onScroll, hold, release } = useLoopingCarousel(row.cards.length, width, row.seconds);
  const { open, canOpen } = useOpenTarget();
  const press = (card: SlidingCard) => {
    const target = { targetType: card.targetType, targetId: card.targetId, targetParentId: card.targetParentId, label: card.title };
    if (canOpen(target)) open(target);
  };

  return <View testID={`sliding-banners-${row.id}`} style={styles.root}>
    <Animated.FlatList
      // A new card count starts the loop again from its middle.
      key={`${row.cards.length}:${width}`}
      ref={ref}
      testID={`sliding-banners-list-${row.id}`}
      horizontal
      data={slots}
      keyExtractor={(slot) => String(slot)}
      renderItem={({ item: slot }) => {
        const card = row.cards[slot % row.cards.length]!;
        return <CarouselSlot card={card} index={slot} scrollX={scrollX} width={width} height={height} onPress={() => press(card)} />;
      }}
      getItemLayout={(_data, index) => ({ length: width, offset: width * index, index })}
      initialScrollIndex={start}
      initialNumToRender={3}
      maxToRenderPerBatch={3}
      windowSize={5}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: side }}
      snapToInterval={width}
      disableIntervalMomentum
      decelerationRate="fast"
      onScroll={onScroll}
      scrollEventThrottle={16}
      onScrollBeginDrag={hold}
      onScrollEndDrag={release}
    />
  </View>;
}

const styles = StyleSheet.create({ root: { backgroundColor: '#FFFFFF', paddingVertical: 10 } });
