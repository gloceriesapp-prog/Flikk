import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, interpolate, runOnJS, useAnimatedReaction, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import type { Campaigns, CampaignTarget } from '../../../../../../packages/home-content/campaignCards.js';
import { useLanguageRender } from '../../../features/language/translate';
import { useOpenTarget } from '../category-cards/useOpenTarget';
import { useLoopingCarousel } from '../sliding-banners/useLoopingCarousel';
import { CampaignCard } from './CampaignCard';
import { campaignLayout } from './campaignLayout';
import { useCampaignTintStore } from './campaignTintStore';

const SIDE_SCALE = 0.9;
const setFront = (front: number) => useCampaignTintStore.setState({ front });

// Slots touch each other; shrinking the side cards is what makes the gap.
function Slot({ index, scrollX, width, children }: { index: number; scrollX: SharedValue<number>; width: number; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(scrollX.value, [(index - 1) * width, index * width, (index + 1) * width], [SIDE_SCALE, 1, SIDE_SCALE], Extrapolation.CLAMP) }],
  }));
  return <Animated.View style={[{ width }, style]}>{children}</Animated.View>;
}

// One short bar per card; the front card's is longer.
function Dash({ index, count, scrollX, width }: { index: number; count: number; scrollX: SharedValue<number>; width: number }) {
  const style = useAnimatedStyle(() => {
    const position = (scrollX.value / width) % count;
    const away = Math.abs(position - index);
    const near = Math.max(0, 1 - Math.min(away, count - away));
    return { width: 8 + near * 10, opacity: 0.25 + near * 0.6 };
  });
  return <Animated.View style={[styles.dash, style]} />;
}

export function CampaignCarousel({ campaigns }: { campaigns: Campaigns }) {
  useLanguageRender();
  const { width: screen } = useWindowDimensions();
  const { cards, seconds } = campaigns;
  const count = cards.length;
  const layout = campaignLayout(screen, Math.max(...cards.map((card) => card.tiles.length)));
  const { width } = layout;
  const { ref, slots, start, scrollX, onScroll, hold, release } = useLoopingCarousel(count, width, seconds);
  const { open, canOpen } = useOpenTarget();
  const press = (item: CampaignTarget, label: string) => {
    const target = { targetType: item.targetType, targetId: item.targetId, targetParentId: item.targetParentId, label };
    if (canOpen(target)) open(target);
  };

  const colours = cards.map((card) => card.headerColor).join();
  useEffect(() => {
    useCampaignTintStore.setState({ row: { position: scrollX, width, colours: colours.split(',') }, front: 0 });
  }, [scrollX, width, colours]);
  useAnimatedReaction(
    () => Math.round(scrollX.value / width) % count,
    (front, previous) => { if (front !== previous) runOnJS(setFront)(front); },
    [width, count],
  );
  // No point sliding (and recolouring the header) once it is scrolled out of sight.
  const away = useCampaignTintStore((state) => state.scrolledAway);
  useEffect(() => {
    if (away) hold(); else release();
  }, [away, hold, release]);

  return <View testID="campaign-carousel" style={styles.root}>
    <Animated.FlatList
      // A new card count starts the loop again from its middle.
      key={`${count}:${width}`}
      ref={ref}
      testID="campaign-carousel-list"
      horizontal
      data={slots}
      keyExtractor={(slot) => String(slot)}
      renderItem={({ item: slot }) => (
        <Slot index={slot} scrollX={scrollX} width={width}>
          <CampaignCard index={slot % count} card={cards[slot % count]!} layout={layout} onOpen={press} />
        </Slot>
      )}
      getItemLayout={(_data, index) => ({ length: width, offset: width * index, index })}
      initialScrollIndex={start}
      initialNumToRender={3}
      maxToRenderPerBatch={3}
      windowSize={5}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: (screen - width) / 2 }}
      snapToInterval={width}
      disableIntervalMomentum
      decelerationRate="fast"
      onScroll={onScroll}
      scrollEventThrottle={16}
      onScrollBeginDrag={hold}
      onScrollEndDrag={release}
    />
    {count > 1 ? <View style={styles.dashes}>
      {cards.map((card, index) => <Dash key={`${index}:${card.headerImageUrl}`} index={index} count={count} scrollX={scrollX} width={width} />)}
    </View> : null}
  </View>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#FFFFFF', paddingTop: 10, paddingBottom: 8 },
  dashes: { flexDirection: 'row', justifyContent: 'center', gap: 5, marginTop: 8 },
  dash: { height: 3, borderRadius: 2, backgroundColor: '#101C10' },
});
