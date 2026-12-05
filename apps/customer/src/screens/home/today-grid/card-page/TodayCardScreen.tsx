import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../../features/language/translate";
// Card pages read the published page and its eligible inventory together.
// Older cards retain their original banner/title/three-column product grid.
import { FlatList, Pressable, View, useWindowDimensions } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCopyImage } from '../../../../api/appConfig';
import { ScreenStatusBar as StatusBar } from '../../../../components/ScreenStatusBar';
import { useCollectionBottomPadding } from '../../../../navigation/home/useCollectionBottomPadding';
import type { AppStackParamList } from '../../../../navigation/types';
import { useLocationStore } from '../../../../store/useLocationStore';
import { FloatingBackButton } from '../../category-page/components/FloatingBackButton';
import { HomeCategoryBanner } from '../../category-page/components/HomeCategoryBanner';
import { BrowseLoadingText, BROWSE_LOADING_COPY } from '../../loading/BrowseLoadingText';
import { ProductCard } from '../../products/ProductCard';
import type { Product } from '../../products/types';
import type { CardPageSection } from '../../../../../../../packages/today-grid/index.js';
import { DEFAULT_HEADER_IMAGE, HEADER_IMAGE_KEY } from '../TodayGridSection';
import { loadCardPage } from './cardProducts';
import { CardPageSectionView } from './CardPageSectionView';

const EMPTY: Product[] = [];
export function TodayCardScreen({ route, navigation }: NativeStackScreenProps<AppStackParamList, 'TodayCard'>) {
  useLanguageRender();
  const { card } = route.params;
  const isFocused = useIsFocused();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const paddingBottom = useCollectionBottomPadding(112);
  const location = useLocationStore(state => state.location);
  const headerImage = useCopyImage(HEADER_IMAGE_KEY, DEFAULT_HEADER_IMAGE);
  const result = useQuery({
    queryKey: ['home', 'today-grid', 'card-page', card.id, location?.latitude, location?.longitude, card.page ?? null],
    queryFn: ({ signal }) => loadCardPage(card, signal), staleTime: 60_000,
  });
  const page = result.data?.page === undefined ? card.page : result.data.page;
  const bannerUrl = result.data?.bannerUrl === undefined ? card.bannerUrl : result.data.bannerUrl;
  const custom = page?.enabled === true;
  const products = result.data?.products ?? EMPTY;
  const pageProducts = result.data?.pageProducts ?? products;
  const showHeader = !custom || page.showHeader;
  const sections: (CardPageSection | { id: string; kind: 'legacy' })[] = custom
    ? page.sections.filter(section => section.enabled) : [{ id: 'legacy', kind: 'legacy' }];
  const title = custom && page.title ? page.title : card.title;
  const hasProducts = !custom || sections.some(section => section.kind === 'products');
  const status = hasProducts && (result.isPending || result.isError || (!products.length && !pageProducts.length));
  const tile = Math.floor((width - 24) / 3);
  return <View className="flex-1" style={{ backgroundColor: custom ? page.backgroundColor ?? '#FFFFFF' : '#FFFFFF' }}>
    {isFocused && <StatusBar style="dark" />}
    <FlatList data={sections} keyExtractor={section => section.id} bounces={false} overScrollMode="never"
      contentInsetAdjustmentBehavior="never" contentContainerStyle={{ paddingBottom }} initialNumToRender={2} maxToRenderPerBatch={2} windowSize={5}
      ListHeaderComponent={<>
        {showHeader && <HomeCategoryBanner imageUri={bannerUrl ?? headerImage} bottomEdge="straight" />}
        <View style={{ paddingTop: showHeader ? 0 : insets.top + 64 }}>
          <Text accessibilityRole="header" className="px-4 pb-2 text-[22px] font-semibold tracking-[-0.4px] text-ink">{title}</Text>
          {custom && !!page.subtitle && <Text className="px-4 pb-3 text-[14px] leading-5 text-ink/55">{page.subtitle}</Text>}
        </View>
        {!!status && (result.isPending
          ? <View className="py-12"><BrowseLoadingText message={BROWSE_LOADING_COPY.all} /></View>
          : <View className="items-center gap-4 px-6 py-12">
            <Text className="text-center text-sm text-ink/60">{result.isError ? translateUI("ui.b218e9bfe4a07594", undefined, "We couldn’t load these items.") : translateUI("ui.e41325a3ec364af1", undefined, "These items just sold out. Check back soon.")}</Text>
            <Pressable accessibilityRole="button" onPress={result.isError ? () => void result.refetch() : () => navigation.goBack()} className="min-h-11 justify-center rounded-2xl bg-[#F3F4F6] px-5">
              <Text className="font-semibold text-ink">{result.isError ? translateUI("ui.d8b8392e2c542950", undefined, "Try again") : translateUI("ui.eec78426776352f1", undefined, "Back to Home")}</Text>
            </Pressable>
          </View>)}
      </>}
      renderItem={({ item }) => item.kind === 'legacy'
        ? <View className="flex-row flex-wrap px-3" testID="today-card-products">
          {products.map(product => <View key={product.id} className="px-1 pb-5" style={{ width: tile }}>
            <ProductCard product={product} widthClassName="w-full" showDiscountBadge={card.target.type === 'action' && card.target.id === 'offers'} />
          </View>)}
        </View>
        : <CardPageSectionView section={item} products={products} pageProducts={pageProducts} />}
    />
    <FloatingBackButton onPress={() => navigation.goBack()} />
  </View>;
}
