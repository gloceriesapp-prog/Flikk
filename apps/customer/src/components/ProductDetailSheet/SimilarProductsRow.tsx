import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
import { ScreenSkeleton } from '../loading/ScreenSkeleton';
import { useState } from 'react';
import Svg, { Path } from 'react-native-svg';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { IconlyArrowLeft } from '../icons/iconly';
import { APP_FONT } from '../../theme/fonts';
import { SelfServiceProductCardView } from '../../screens/home/products/ProductCardView';
import { HORIZONTAL_PRODUCT_CARD_GAP, horizontalProductCardWidth } from '../../screens/home/products/horizontalProductLayout';
import type { Product } from '../../screens/home/products/types';
import { useSimilarProducts } from './useSimilarProducts';

interface Props {
  product: Product;
  onSelect?: (product: Product) => void;
}

// One recommendation source for the six-card preview and the full paged list.
export function SimilarProductsRow({ product, onSelect }: Props) {
  useLanguageRender();
  const { width } = useWindowDimensions();
  const cardWidth = horizontalProductCardWidth(width);
  const query = useSimilarProducts(product.categoryLabel, product.id, product.storeId, !product.relatedProducts, product.browseStoreId);
  const candidates = product.relatedProducts ?? query.data?.pages.flatMap((page) => page.products) ?? [];
  const products = [...new Map(candidates.filter((item) => item.id !== product.id && (!product.browseStoreId || item.storeId === product.browseStoreId)).map((item) => [item.id, item])).values()];
  const [showAll, setShowAll] = useState(false);
  const insets = useSafeAreaInsets();
  const open = (item: Product) => { setShowAll(false); onSelect?.(item); };
  if (!products.length && !query.isFetching && !query.isError) return null;
  return (
    <View className="relative bg-white px-4 pb-5 pt-6" style={{ marginTop: 16 }}>
      {/* Native vector edge blends the white section into the grey sheet. */}
      <Svg pointerEvents="none" accessible={false} width="100%" height={18} viewBox="0 0 400 18" preserveAspectRatio="none"
        style={{ position: 'absolute', top: -16, left: 0, right: 0 }}>
        <Path d="M0 10 C55 0 100 0 150 7 C215 17 270 1 325 4 C360 6 380 11 400 6 L400 18 L0 18 Z" fill="#FFFFFF" />
      </Svg>
      <Text accessibilityRole="header" className="mb-4 text-[18px] leading-[25px] text-ink" style={{ fontFamily: APP_FONT.bold }}>{translateUI("ui.925a46fefcd19d1a", undefined, "You may also like")}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-1"
        contentContainerClassName="items-start pb-4"
        contentContainerStyle={{ gap: HORIZONTAL_PRODUCT_CARD_GAP, paddingLeft: 4, paddingRight: 10 }}
        snapToInterval={cardWidth + HORIZONTAL_PRODUCT_CARD_GAP} snapToAlignment="start" decelerationRate="fast">
        {products.slice(0, 6).map((item) => (
          <View key={item.id} style={{ width: cardWidth }}>
            <SelfServiceProductCardView product={item} widthClassName="w-full" onPress={() => open(item)} />
          </View>
        ))}
      </ScrollView>
      {query.isFetching && !products.length ? <ScreenSkeleton rows={1} label={translateUI("ui.c5ea6e3c2fbbe3c0", undefined, "Loading similar products")} /> : null}
      {query.isError && !products.length ? (
        <Pressable accessibilityRole="button" onPress={() => { void query.refetch(); }} className="py-3">
          <Text className="text-center text-[13px] text-ink/60">{translateUI("ui.cc76867619da500c", undefined, "Couldn’t load recommendations. Tap to retry.")}</Text>
        </Pressable>
      ) : null}
      {products.length > 6 || query.hasNextPage ? (
        <Pressable accessibilityRole="button" onPress={() => setShowAll(true)} className="items-center rounded-xl bg-[#F3F4F5] px-4 py-3">
          <Text className="text-[14px] text-ink" style={{ fontFamily: APP_FONT.bold }}>{translateUI("ui.0a7988dac6799234", undefined, "See all recommendations")}</Text>
        </Pressable>
      ) : null}
      <Modal visible={showAll} animationType="slide" onRequestClose={() => setShowAll(false)}>
        <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#FFFFFF', paddingTop: insets.top }}>
          <View className="flex-row items-center border-b border-[#ECECEC] px-4 py-3">
            <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.640173c2be8ce6c5", undefined, "Back to product")} onPress={() => setShowAll(false)} className="h-10 w-10 items-center justify-center rounded-full bg-white">
              <IconlyArrowLeft size={24} />
            </Pressable>
            <Text className="ml-2 flex-1 text-[18px] text-ink" style={{ fontFamily: APP_FONT.bold }}>{translateUI("ui.925a46fefcd19d1a", undefined, "You may also like")}</Text>
          </View>
          <FlatList
            data={products}
            numColumns={3}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 16, paddingBottom: insets.bottom + 24 }}
            renderItem={({ item }) => (
              <View style={{ width: '33.333333%', paddingHorizontal: 4, marginBottom: 16 }}>
                <SelfServiceProductCardView product={item} widthClassName="w-full" onPress={() => open(item)} />
              </View>
            )}
            onEndReachedThreshold={0.4}
            onEndReached={() => { if (query.hasNextPage && !query.isFetchingNextPage && !query.isFetchNextPageError) void query.fetchNextPage(); }}
            ListFooterComponent={query.isFetchingNextPage ? <ActivityIndicator accessibilityLabel={translateUI("ui.495acc6fa674775f", undefined, "Loading more products")} /> : query.isFetchNextPageError ? (
              <Pressable accessibilityRole="button" onPress={() => { void query.fetchNextPage(); }} className="py-4"><Text className="text-center text-ink">{translateUI("ui.b384bbcec214357e", undefined, "Retry loading more products")}</Text></Pressable>
            ) : null}
          />
        </GestureHandlerRootView>
      </Modal>
    </View>
  );
}
