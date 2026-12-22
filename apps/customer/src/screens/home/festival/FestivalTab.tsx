import { View } from 'react-native';
import type { RemoteHomeTab } from '../data/useHomeTabs';
import { HomeTabTileGrid } from '../hometab/HomeTabTileGrid';
import { useManagedHomeSectionItems } from '../content/ManagedHomeTab';
import { CHRISTMAS_CARDS_ID } from '../content/contracts';
import { FestivalBanner } from './banner/FestivalBanner';
import { FestivalGreetingPanel } from './greeting/FestivalGreetingPanel';

// Both managed Festivals and legacy seasonal destinations use published
// sections. Curating the shared product rail must not replace every shelf.
export function FestivalTab({ tab }: { tab: RemoteHomeTab }) {
  const festival = tab.festival;
  const sections = useManagedHomeSectionItems('festivals');
  const hasExtras = tab.tiles.length > 0 || tab.banners.length > 0;
  return <View>
    {festival?.enabled ? <View style={{ backgroundColor: festival.backgroundColor }}>
      <FestivalBanner uri={festival.bannerImageUri} label={festival.title} backgroundColor={festival.backgroundColor} />
      {sections.filter(section => section.key === CHRISTMAS_CARDS_ID).map(section => <View key={section.key}>{section.node}</View>)}
      <FestivalGreetingPanel festival={festival} />
    </View> : null}
    {sections.filter(section => !festival?.enabled || section.key !== CHRISTMAS_CARDS_ID).map(section => <View key={section.key}>{section.node}</View>)}
    {hasExtras ? <HomeTabTileGrid tab={tab} showProducts={false} /> : null}
  </View>;
}
