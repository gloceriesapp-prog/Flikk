import { useCallback, useMemo } from 'react';
import { ScrollView } from 'react-native';
import { useHomeTabs } from '../data/useHomeTabs';
import { AppTile } from './AppTile';
import { APP_TILE, appTileItems, type AppTileItem } from './appTiles';
import { useAppTileStore } from './useAppTileStore';

// Home header, above the delivery time: a sideways row of section tiles.
// A tap only picks the tile; HomeScreen shows its content below, in place.
export function HomeAppTiles() {
  const tabs = useHomeTabs();
  const items = useMemo(() => appTileItems(tabs.data), [tabs.data]);
  const selected = useAppTileStore(state => state.selected);
  const select = useAppTileStore(state => state.select);
  const pick = useCallback((item: AppTileItem) => select(item.id), [select]);
  return <ScrollView testID="home-app-tiles" horizontal showsHorizontalScrollIndicator={false}
    contentContainerStyle={{ paddingHorizontal: APP_TILE.inset, gap: APP_TILE.gap, paddingTop: 10, paddingBottom: 12 }}>
    {items.map(item => <AppTile key={item.id} item={item} picked={item.id === selected} onPress={pick} />)}
  </ScrollView>;
}
