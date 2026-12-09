import type { RemoteHomeTab } from '../data/useHomeTabs';
import { SweetsTabContent } from '../sweets/SweetsTabContent';
import { BakeryFreshnessBanner } from '../bakery/BakeryFreshnessBanner';
import { GroceriesTab } from '../groceries/GroceriesTab';
import { FreshTab } from '../fresh/FreshTab';
import { RegionalTab } from '../regional/RegionalTab';
import { FestivalTab } from '../festival/FestivalTab';
import { ManagedHomeTab } from '../content/ManagedHomeTab';
import { HomeTabExtras, HomeTabTileGrid } from '../hometab/HomeTabTileGrid';
import { CategoryDeliveryNote, MEAT_CATEGORIES } from './components/CategoryDeliveryNote';

// Resolve by managed identity first, so admin display-name changes cannot
// send Grocery/Fresh/Regional to a different template.
export function homeCategoryKind(tab: RemoteHomeTab) {
  if (tab.contentKey === 'festivals') return 'festival';
  if (tab.contentKey) return tab.contentKey === 'grocery' ? 'groceries' : tab.contentKey;
  if (tab.festival) return 'festival';
  const names: Record<string, string> = {
    grocery: 'groceries', groceries: 'groceries', fresh: 'fresh', meat: 'meat',
    'fruit & veg': 'fresh', 'meat & fish': 'meat-fish', 'fish & meat': 'meat-fish',
    sweets: 'sweets', bakery: 'bakery', bakeries: 'bakery', protein: 'protein', regional: 'regional',
  };
  return names[tab.name.trim().toLowerCase()];
}

export function homeCategoryHeaderName(tab: RemoteHomeTab): string {
  return tab.contentKey === 'grocery' ? 'groceries' : tab.contentKey ?? tab.name;
}

// The dedicated page mounts the original components rather than copies.
// Changes to their sections, product logic or admin data apply everywhere.
// Managed tabs use custom category tiles from Category-tab content only.
// Keep promotional banners without duplicating the legacy Home tabs tile grid.
export function HomeCategoryContent({ tab }: { tab: RemoteHomeTab }) {
  if (tab.contentKey?.startsWith('custom-')) return <ManagedHomeTab tabKey={tab.contentKey} />;
  switch (homeCategoryKind(tab)) {
    case 'sweets': return <SweetsTabContent categoryImageUrl={tab.imageUrl} bannerImageUrl={tab.headerImageUrl || tab.banners[0]?.imageUrl} />;
    case 'groceries': return <><HomeTabExtras tab={tab} showCategoryTiles={false} /><GroceriesTab /></>;
    case 'fresh': return <><HomeTabExtras tab={tab} showCategoryTiles={false} /><FreshTab /></>;
    // Bakery/Protein/Meat & Fish: admin tiles + real category browse.
    case 'bakery': return <><BakeryFreshnessBanner /><HomeTabTileGrid tab={tab} /></>;
    case 'regional': return <><HomeTabExtras tab={tab} showCategoryTiles={false} /><RegionalTab /></>;
    // Festivals & Meat: managed Home-Tab-Content tabs, same pattern as
    // Grocery/Fresh/Regional (custom tiles belong to the managed layout).
    case 'festivals': return <FestivalTab tab={tab} />;
    case 'meat': return <><CategoryDeliveryNote categories={MEAT_CATEGORIES} /><HomeTabExtras tab={tab} categoryStyle="meat" showCategoryTiles={false} /><ManagedHomeTab tabKey="meat" /></>;
    case 'meat-fish': return <><CategoryDeliveryNote categories={MEAT_CATEGORIES} /><HomeTabTileGrid tab={tab} categoryStyle="meat" /></>;
    case 'festival': return <FestivalTab tab={tab} />;
    default: return <HomeTabTileGrid tab={tab} />;
  }
}
