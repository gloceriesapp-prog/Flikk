import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
import { PAGE_TITLE_CLASS_NAME } from '../../theme/typography';
import { ScreenSkeleton } from '../../components/loading/ScreenSkeleton';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { fetchAllPopularBrands } from '../../api/brands';
import { AppImage } from '../../components/AppImage';
import { IconlyArrowLeft } from '../../components/icons/iconly';
import { ScreenStatusBar } from '../../components/ScreenStatusBar';
import type { AppStackParamList } from '../../navigation/types';
import { colors } from '../../theme/tokens';
import { useCollectionBottomPadding } from '../../navigation/home/useCollectionBottomPadding';

type Props = NativeStackScreenProps<AppStackParamList, 'AllBrands'>;

export function AllBrandsScreen({ navigation }: Props) {
  useLanguageRender();
  const listBottomPadding = useCollectionBottomPadding(32);
  const query = useInfiniteQuery({
    queryKey: ['popular-brands', 'directory'],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => fetchAllPopularBrands(pageParam, signal),
    getNextPageParam: page => page.nextCursor ?? undefined,
    staleTime: 60_000,
  });
  // Admin edits during pagination must not create duplicate React keys.
  const brands = [...new Map(query.data?.pages.flatMap(page => page.brands).map(brand => [brand.id, brand])).values()];
  const loadMore = () => {
    if (query.hasNextPage && !query.isFetching) void query.fetchNextPage();
  };
  return (
    <View className="flex-1 bg-white pt-safe">
      <ScreenStatusBar style="dark" />
      <View className="flex-row items-center gap-2 px-4 py-2">
        <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.6aadac2f2b7a6b8e", undefined, "Go back")} onPress={() => navigation.goBack()}
          className="h-11 w-11 items-center justify-center">
          <IconlyArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <Text accessibilityRole="header" className={`${PAGE_TITLE_CLASS_NAME} text-ink`}>{translateUI("ui.097b6a51e3476f7c", undefined, "Popular Brands")}</Text>
      </View>
      <FlatList data={brands} numColumns={5} keyExtractor={brand => brand.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: listBottomPadding }}
        onEndReached={loadMore} onEndReachedThreshold={0.4}
        onRefresh={() => void query.refetch()} refreshing={query.isRefetching}
        ListEmptyComponent={<View className="items-center gap-3 py-10">
          {query.isPending ? <ScreenSkeleton layout="categories" label={translateUI("ui.c2e9353c5f2b66a6", undefined, "Loading brands")} />
            : query.isError ? <Pressable accessibilityRole="button" onPress={() => void query.refetch()} className="min-h-11 justify-center">
              <Text className="font-semibold text-primary">{translateUI("ui.17dfa160ba864dff", undefined, "Couldn’t load brands. Try again")}</Text>
            </Pressable> : <Text className="text-sm text-ink/60">{translateUI("ui.f67d9af02924364c", undefined, "Brands will appear here soon.")}</Text>}
        </View>}
        ListFooterComponent={query.isFetchingNextPage ? <ActivityIndicator className="py-4" color={colors.ink} />
          : query.isFetchNextPageError ? <Pressable accessibilityRole="button" onPress={loadMore} className="min-h-11 items-center justify-center">
            <Text className="font-semibold text-primary">{translateUI("ui.6c13d1198cd5a43d", undefined, "Retry loading more")}</Text>
          </Pressable> : null}
        renderItem={({ item }) => <View style={{ width: '20%', paddingHorizontal: 4, paddingBottom: 16 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={item.name}
            onPress={() => navigation.navigate('BrandProducts', { brand: item })}
            className="aspect-square overflow-hidden rounded-2xl bg-gray-100 active:opacity-75">
            <AppImage source={{ uri: item.imageUrl }} style={{ width: '100%', height: '100%' }} contentFit="contain" />
          </Pressable>
          <Text numberOfLines={2} className="mt-2 text-center text-xs font-medium text-ink">{item.name}</Text>
        </View>} />
    </View>
  );
}
