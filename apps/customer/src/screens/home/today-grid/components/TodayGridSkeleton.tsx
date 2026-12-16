import { View, useWindowDimensions } from 'react-native';
import { bentoCarouselMetrics, BENTO_PALETTES } from '../carousel/carouselLayout';

export function TodayGridSkeleton() {
  const { width } = useWindowDimensions();
  const { panelWidth } = bentoCarouselMetrics(width);
  return <View testID="today-grid-skeleton" accessibilityLabel="Loading today’s picks" style={{ backgroundColor: '#FFFFFF', alignItems: 'center' }}>
    <View style={{ width: panelWidth, borderRadius: 20, padding: 8, gap: 6, marginTop: 18, marginBottom: 10, backgroundColor: BENTO_PALETTES[0].background }}>
      <View style={{ height: 52 }} />
      <View style={{ gap: 10 }}>{[0, 1, 2].map(i => <View key={i} style={{ height: 74, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.6)' }} />)}</View>
      <View style={{ height: 30, borderRadius: 22, backgroundColor: '#FFFFFF' }} />
    </View>
  </View>;
}
