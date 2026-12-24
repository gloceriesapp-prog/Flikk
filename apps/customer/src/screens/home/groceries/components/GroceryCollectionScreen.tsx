import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { BrowseLoadingText, BROWSE_LOADING_COPY } from '../../loading/BrowseLoadingText';
import { Pressable, View } from 'react-native';
import { ScreenStatusBar as StatusBar } from '../../../../components/ScreenStatusBar';
import { FlashList } from '@shopify/flash-list';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../../navigation/types';
import { CategoryDetailHeader } from '../../../category-detail/components/CategoryDetailHeader';
import type { Product } from '../../products/types';
import { GroceryProductTile } from './GroceryProductTile';
import { mapApiProduct } from '../../../../api/products';
import { useNearbyGroceryInventory } from '../useNearbyGroceryInventory';
import { selectBalancedProducts } from '../selectBalancedProducts';

interface Props {
  title: string;
  groups: RegExp[];
  previewProducts?: Product[];
}

export function GroceryCollectionScreen({ title, groups, previewProducts = [] }: Props) {
  useLanguageRender();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { visibleProducts, hasLocation, isLoading, isError, retry } = useNearbyGroceryInventory();
  const realProducts = selectBalancedProducts(visibleProducts, groups, visibleProducts.length).map(mapApiProduct);
  const previewOnly = __DEV__ && process.env.EXPO_PUBLIC_ENABLE_DESIGN_PREVIEWS === 'true' && realProducts.length === 0 && previewProducts.length > 0;
  const products = previewOnly ? previewProducts : realProducts;

  return (
    <View className="flex-1 bg-white pt-safe">
      <StatusBar style="dark" />
      <CategoryDetailHeader title={title} onBack={() => navigation.goBack()} onSearch={() => navigation.navigate('Search')} />
      {previewOnly && <Text className="px-5 pb-2 text-[11px] text-ink/50">{translateUI("ui.f903e38914153ce1", undefined, "Design preview · Sample products and prices")}</Text>}
      {products.length > 0 ? (
        <FlashList
          data={products}
          numColumns={2}
          keyExtractor={(product) => product.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}
          renderItem={({ item }) => <View className="flex-1 px-1 pb-6"><GroceryProductTile product={item} previewOnly={previewOnly} imageAction="add" /></View>}
        />
      ) : (
        <View className="flex-1 items-center justify-center gap-4 px-6">
          {!hasLocation ? (
            <>
              <Text className="text-center text-sm text-ink/60">{translateUI("ui.09131ab79ba50e55", undefined, "Choose your delivery address to browse ")}{title.toLowerCase()}.</Text>
              <Pressable accessibilityRole="button" onPress={() => navigation.navigate('SelectLocation')} className="min-h-12 justify-center rounded-2xl bg-primary px-5"><Text className="font-semibold text-white">{translateUI("ui.83bbbb83cfbe9867", undefined, "Choose location")}</Text></Pressable>
            </>
          ) : isLoading ? (
            <BrowseLoadingText message={BROWSE_LOADING_COPY.grocery} />
          ) : isError ? (
            <>
              <Text className="text-center text-sm text-ink/60">{translateUI("ui.8f0481109fe299eb", undefined, "We couldn’t load ")}{title.toLowerCase()}.</Text>
              <Pressable accessibilityRole="button" onPress={retry} className="min-h-12 justify-center rounded-2xl bg-primary px-5"><Text className="font-semibold text-white">{translateUI("ui.d8b8392e2c542950", undefined, "Try again")}</Text></Pressable>
            </>
          ) : (
            <Text className="text-center text-sm text-ink/60">{translateUI("ui.05f8bb36f8813cd8", undefined, "No ")}{title.toLowerCase()} {translateUI("ui.383d9f91e653e27b", undefined, " available from nearby shops right now.")}</Text>
          )}
        </View>
      )}
    </View>
  );
}
