import { useCallback, useMemo } from 'react';
import { ScrollView } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../navigation/types';
import { useHomeTabs } from '../data/useHomeTabs';
import { useHomeModeStore } from '../mode-switch/useHomeModeStore';
import { AppTile } from './AppTile';
import { APP_TILE, appTileItems, type AppTileItem } from './appTiles';

// Home header, above the delivery time: a sideways row of section tiles.
// Gloceries and Udupi switch Home's mode; Fresh and Meat open their tab;
// Pre-order opens its page.
export function HomeAppTiles() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const setMode = useHomeModeStore(state => state.setMode);
  const tabs = useHomeTabs();
  const items = useMemo(() => appTileItems(tabs.data), [tabs.data]);
  const open = useCallback((item: AppTileItem) => {
    if (item.id === 'gloceries' || item.id === 'udupi') return setMode(item.id === 'udupi' ? 'udupi' : 'gloceries');
    if (item.id === 'preorder') return navigation.navigate('PreOrder');
    if (item.tabId) navigation.push('HomeCategory', { tabId: item.tabId });
  }, [navigation, setMode]);
  return <ScrollView testID="home-app-tiles" horizontal showsHorizontalScrollIndicator={false}
    contentContainerStyle={{ paddingHorizontal: APP_TILE.inset, gap: APP_TILE.gap, paddingTop: 10, paddingBottom: 12 }}>
    {items.map(item => <AppTile key={item.id} item={item} onPress={open} />)}
  </ScrollView>;
}
