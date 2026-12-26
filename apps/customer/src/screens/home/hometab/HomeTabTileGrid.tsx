import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { ANDROID_SECTION_HEADING } from '../../../theme/typography';
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { ScreenSkeleton } from '../../../components/loading/ScreenSkeleton';
// Generic body for any admin-managed Home tab (Bakery, Protein, Meat & Fish
// and every tab without a dedicated template). Everything is admin data from
// GET /home-tabs — no hardcoded category ids:
//   - tiles: a tile linked to a category/subcategory in admin's Home
//     Categories screen opens CategoryDetail for that real category;
//     unlinked tiles are display-only.
//   - products: the generic category browse (GET /browse/category) for the
//     tab's linked category — the single category every linked tile shares,
//     otherwise the first linked tile's own target.
//   - every poster banner (HomeTabExtras, also used by managed tabs).
// Shows a real empty state when the tab has no linked category or the
// category truly has no products near the pin.

import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppImage as Image } from '../../../components/AppImage';
import { PLACEHOLDER_IMAGE_URI } from '../../../theme/placeholderImage';
import { PosterBanner } from '../category-tab/components/PosterBanner';
import { ProductCard } from '../products/ProductCard';
import { SectionTitle } from '../components/SectionTitle';
import { useCategoryProducts, useSubCategoryProducts } from '../../category-detail/useRealCategoryDetail';
import { useCopy } from '../../../api/appConfig';
import type { HomeTabTileLink, RemoteHomeTab, RemoteHomeTabTile } from '../data/useHomeTabs';
import type { AppStackParamList } from '../../../navigation/types';

interface Props {
  tab: RemoteHomeTab;
  // Festival renders its own product sections above the tiles.
  showProducts?: boolean;
  categoryStyle?: 'default' | 'meat';
}

// Exactly 4 columns, guaranteed — each cell is a true 25% width (see
// the old SubCategoryGrid note, same bug/fix).
const GAP = 12;

export function tabBrowseTarget(tiles: RemoteHomeTabTile[]): HomeTabTileLink | undefined {
  const links = tiles.flatMap((t) => (t.link ? [t.link] : []));
  if (links.length === 0) return undefined;
  const parents = new Set(links.map((l) => l.categoryId));
  return parents.size === 1 ? { type: 'category', id: links[0]!.categoryId, categoryId: links[0]!.categoryId } : links[0];
}

function TabProducts({ target }: { target?: HomeTabTileLink }) {
  useLanguageRender();
  const title = useCopy('home.categoryTab.products.title');
  const emptyTitle = useCopy('home.categoryTab.empty.title');
  const emptySubtitle = useCopy('home.categoryTab.empty.subtitle');
  const byCategory = useCategoryProducts(target?.type === 'category' ? target.id : '');
  const bySub = useSubCategoryProducts(target?.type === 'subcategory' ? target.id : undefined);
  const query = target?.type === 'subcategory' ? bySub : byCategory;
  const products = query.data?.pages.flatMap((p) => p.products) ?? [];

  if (target && query.isPending && query.fetchStatus !== 'idle') {
    return <ScreenSkeleton label={translateUI("ui.830bd5128d9e8e94", undefined, "Loading products")} />;
  }
  if (products.length === 0) {
    return (
      <View className="items-center gap-2 px-6 py-12">
        <Text className="text-center text-base font-semibold text-ink">{query.isError ? translateUI("ui.252b99c4a76398a5", undefined, "Couldn’t load products.") : emptyTitle}</Text>
        {query.isError ? (
          <Pressable accessibilityRole="button" onPress={() => void query.refetch()}><Text className="font-semibold text-[#155DFC]">{translateUI("ui.d8b8392e2c542950", undefined, "Try again")}</Text></Pressable>
        ) : <Text className="text-center text-sm text-ink/50">{emptySubtitle}</Text>}
      </View>
    );
  }
  return (
    <View className="pt-6">
      <SectionTitle>{title}</SectionTitle>
      <View className="mx-1 flex-row flex-wrap gap-y-5">
        {products.map((product) => (
          <View key={product.id} className="px-1" style={{ width: '33.333333%' }}>
            <ProductCard product={product} widthClassName="w-full" showDiscountBadge />
          </View>
        ))}
      </View>
      {query.hasNextPage && (
        <Pressable accessibilityRole="button" disabled={query.isFetchingNextPage} onPress={() => void query.fetchNextPage()} className="items-center py-4">
          <Text className="font-semibold text-[#155DFC]">{query.isFetchingNextPage ? translateUI("ui.ba3bbbe10d8bef66", undefined, "Loading…") : translateUI("ui.194a4b4728e0cb06", undefined, "Load more products")}</Text>
        </Pressable>
      )}
    </View>
  );
}

// Admin tiles + every "Ads & posters" banner for a tab. Shared by the
// generic tab body and the managed Groceries/Fresh/Regional/Bakery tabs, so
// tiles and banners set in Home Categories show on every tab.
export function HomeTabExtras({ tab, categoryStyle = 'default', showCategoryTiles = true }: { tab: RemoteHomeTab; categoryStyle?: 'default' | 'meat'; showCategoryTiles?: boolean }) {
  useLanguageRender();
  const isMeat = categoryStyle === 'meat';
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  if ((!showCategoryTiles || tab.tiles.length === 0) && tab.banners.length === 0) return null;

  return (
    <View>
      {showCategoryTiles && tab.tiles.length > 0 && (
        <View className="px-5 pt-6" style={isMeat ? { width: '100%', maxWidth: 560, alignSelf: 'center' } : undefined}>
          {isMeat && <Text accessibilityRole="header" className="mb-4 text-[20px] font-bold tracking-tight text-ink" style={ANDROID_SECTION_HEADING}>{translateUI("ui.a9dbe2a0f2abbd84", undefined, "Shop by category")}</Text>}
          <View className="flex-row flex-wrap" style={{ marginHorizontal: -GAP / 2 }}>
            {tab.tiles.map((tile) => (
              <Pressable
                key={tile.id}
                disabled={!tile.link}
                accessibilityRole={tile.link ? 'button' : undefined}
                onPress={() => tile.link && navigation.navigate('CategoryDetail', { categoryId: tile.link.categoryId, label: tile.name })}
                style={{ width: '25%', paddingHorizontal: GAP / 2, paddingBottom: 20 }}
              >
                <View
                  className={isMeat ? 'items-center justify-center overflow-hidden' : 'aspect-square items-center justify-center overflow-hidden rounded-2xl border border-gray-100 shadow-md shadow-black/20'}
                  style={isMeat ? {
                    aspectRatio: 4 / 5.2, backgroundColor: '#FFF1EB',
                    borderTopLeftRadius: 999, borderTopRightRadius: 999,
                    borderBottomLeftRadius: 0, borderBottomRightRadius: 0,
                  } : { backgroundColor: '#EDEDF0' }}
                >
                  <Image source={{ uri: tile.imageUrl || PLACEHOLDER_IMAGE_URI }} className={isMeat ? 'h-[84%] w-[94%]' : 'h-full w-full'} resizeMode={isMeat ? 'contain' : 'cover'} />
                </View>
                <Text className={isMeat ? 'mt-2 text-center text-[13px] font-semibold leading-[17px] tracking-[-0.1px] text-black' : 'text-center text-sm font-semibold leading-4 tracking-[-0.1px] text-black'} numberOfLines={2}>
                  {tile.name}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {tab.banners.map((banner) => <PosterBanner key={banner.id} imageUri={banner.imageUrl} />)}
    </View>
  );
}

export function HomeTabTileGrid({ tab, showProducts = true, categoryStyle = 'default' }: Props) {
  useLanguageRender();
  return (
    <View className="pb-32">
      <HomeTabExtras tab={tab} categoryStyle={categoryStyle} />
      {showProducts && <TabProducts target={tabBrowseTarget(tab.tiles)} />}
    </View>
  );
}
