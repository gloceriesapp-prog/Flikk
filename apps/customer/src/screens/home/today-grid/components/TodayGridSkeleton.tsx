import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { View, useWindowDimensions } from 'react-native';
import { GAP, HEADER_HEIGHT_SCALE, MARGIN, RADIUS, SIDE, gridMetrics } from '../layout';
import { TodayGridBlock } from './TodayGridBlock';

// Same geometry as the live grid, so nothing jumps when data arrives.
export function TodayGridSkeleton() {
  useLanguageRender();
  const { width } = useWindowDimensions();
  const { column, cardHeight, heroHeight } = gridMetrics(width);
  const box = (w: number, h: number) => (
    <View style={{ width: w, height: h, borderRadius: RADIUS, backgroundColor: 'rgba(255,255,255,0.7)' }} />
  );
  return (
    <TodayGridBlock testID="today-grid-skeleton" accessibilityLabel={translateUI("ui.14a72ec4478dee79", undefined, "Loading today’s picks")}>
      <View className="bg-white/60" style={{ marginHorizontal: -SIDE, width: width - MARGIN * 2, height: Math.round((width - MARGIN * 2) / 3 * HEADER_HEIGHT_SCALE), marginBottom: GAP }} />
      <View className="flex-row" style={{ gap: GAP }}>
        <View className="flex-row flex-wrap" style={{ gap: GAP, width: column * 2 + GAP }}>
          {[0, 1, 2, 3].map((i) => <View key={i}>{box(column, cardHeight)}</View>)}
        </View>
        {box(column, heroHeight)}
      </View>
    </TodayGridBlock>
  );
}
