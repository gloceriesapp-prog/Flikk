import { useCallback, useMemo, useState } from 'react';
import { ScrollView, useWindowDimensions } from 'react-native';
import { useHomeTabs } from '../data/useHomeTabs';
import { AppTile } from './AppTile';
import { APP_TILE, appTileItems, appTileSize, type AppTileItem } from './appTiles';
import { useAppTileStore } from './useAppTileStore';

// Home header, above the delivery time: a sideways row of section tiles.
// A tap only picks the tile; HomeScreen shows its content below, in place.
export function HomeAppTiles() {
  const tabs = useHomeTabs();
  const items = useMemo(() => appTileItems(tabs.data), [tabs.data]);
  const { width } = useWindowDimensions();
  const [rowWidth, setRowWidth] = useState(0);
  const size = appTileSize(rowWidth || width, items.length);
  const selected = useAppTileStore(state => state.selected);
  const select = useAppTileStore(state => state.select);
  const pick = useCallback((item: AppTileItem) => select(item.id), [select]);
  return <ScrollView testID="home-app-tiles" horizontal showsHorizontalScrollIndicator={false}
    onLayout={event => setRowWidth(event.nativeEvent.layout.width)}
    contentContainerStyle={{ paddingHorizontal: APP_TILE.inset, gap: APP_TILE.gap, paddingTop: 10, paddingBottom: 12 }}>
    {items.map(item => <AppTile key={item.id} item={item} size={size} picked={item.id === selected} onPress={pick} />)}
  </ScrollView>;
}
