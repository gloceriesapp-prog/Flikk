import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
import { PAGE_TITLE_CLASS_NAME } from '../../theme/typography';
import { useMemo } from 'react';
import { useProductListLoading } from '../../components/media/useProductListLoading';
import { ImageRequestPriorityBoundary } from '../../components/media/ImageRequestPriority';
import { ScreenSkeleton } from '../../components/loading/ScreenSkeleton';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { FlashList } from '@shopify/flash-list';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { fetchBrandProducts } from '../../api/brands';
import { BrandHeader } from './components/BrandHeader';
import { IconlyArrowLeft } from '../../components/icons/iconly';
import { ScreenStatusBar } from '../../components/ScreenStatusBar';
import type { AppStackParamList } from '../../navigation/types';
import { useLocationStore } from '../../store/useLocationStore';
import { colors } from '../../theme/tokens';
import { HeaderEtaPill } from '../../components/EtaPill';
import { GroceryProductTile } from '../home/groceries/components/GroceryProductTile';
import { useCollectionBottomPadding } from '../../navigation/home/useCollectionBottomPadding';

type Props = NativeStackScreenProps<AppStackParamList, 'BrandProducts'>;

export function BrandProductsScreen({ navigation, route }: Props) {
  useLanguageRender();
  const listBottomPadding = useCollectionBottomPadding(40);
  const { brand } = route.params;
  const location = useLocationStore(state => state.location);
  const query = useInfiniteQuery({
    queryKey: ['brand-products', brand.id, location?.latitude, location?.longitude],
    enabled: !!location,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => fetchBrandProducts(brand.id, pageParam, signal),
    getNextPageParam: page => page.nextCursor ?? undefined,
  });
  const firstPage = query.data?.pages[0];
  const currentBrand = firstPage?.brand ?? brand;
  const products = useMemo(() => [...new Map((query.data?.pages.flatMap(page => page.products) ?? []).map(product => [product.id, product])).values()], [query.data?.pages]);
  const loadMore = () => {
    if (query.hasNextPage && !query.isFetching && !query.isFetchNextPageError) void query.fetchNextPage({ cancelRefetch: false });
  };
  const loading = useProductListLoading(products, 2, loadMore);

  return (
    <View className="flex-1 bg-white pt-safe">
      <ScreenStatusBar style="dark" />
      <View className="flex-row items-center gap-2 px-4 py-2">
        <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.6aadac2f2b7a6b8e", undefined, "Go back")} onPress={() => navigation.goBack()}
          className="h-11 w-11 items-center justify-center">
          <IconlyArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <Text accessibilityRole="header" numberOfLines={1} className={`${PAGE_TITLE_CLASS_NAME} shrink text-ink`}>{currentBrand.name}</Text>
        <HeaderEtaPill />
      </View>

      <FlashList
        data={products}
        numColumns={2}
        keyExtractor={product => product.id}
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        onViewableItemsChanged={loading.onViewableItemsChanged}
        viewabilityConfig={loading.viewabilityConfig}
        onRefresh={location ? () => void query.refetch() : undefined}
        refreshing={query.isRefetching}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: listBottomPadding }}
        ListHeaderComponent={<BrandHeader brand={currentBrand} />}
        ListEmptyComponent={
          <View className="items-center gap-3 px-5 py-10">
            {!location ? (
              <Pressable accessibilityRole="button" onPress={() => navigation.navigate('SelectLocation')} className="min-h-11 justify-center px-4">
                <Text className="font-semibold text-primary">{translateUI("ui.95285d56a856ff31", undefined, "Choose delivery location")}</Text>
              </Pressable>
            ) : query.isPending ? <ScreenSkeleton columns={2} label={translateUI("ui.173ef0588de4ede5", undefined, "Loading brand products")} /> : query.isError ? (
              <Pressable accessibilityRole="button" onPress={() => void query.refetch()} className="min-h-11 justify-center px-4">
                <Text className="font-semibold text-primary">{translateUI("ui.2d23581045037e66", undefined, "Couldn’t load products. Try again")}</Text>
              </Pressable>
            ) : <Text className="text-center text-sm text-ink/60">{translateUI("ui.6a771a0a59c74909", undefined, "No products from this brand are available at your address.")}</Text>}
          </View>
        }
        ListFooterComponent={query.isFetchingNextPage ? <ActivityIndicator className="py-4" color={colors.ink} />
          : query.isFetchNextPageError ? (
            <Pressable accessibilityRole="button" onPress={() => { if (!query.isFetching) void query.fetchNextPage({ cancelRefetch: false }); }} className="min-h-11 items-center justify-center">
              <Text className="font-semibold text-primary">{translateUI("ui.6c13d1198cd5a43d", undefined, "Retry loading more")}</Text>
            </Pressable>
          ) : null}
        renderItem={({ item, index }) => (
          <View className="flex-1 px-1 pb-4"><ImageRequestPriorityBoundary priority={loading.visibleIndices.has(index) ? 'high' : 'low'}><GroceryProductTile product={item} /></ImageRequestPriorityBoundary></View>
        )}
      />
    </View>
  );
}
