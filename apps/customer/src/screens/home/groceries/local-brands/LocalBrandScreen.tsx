import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { BrowseLoadingText, BROWSE_LOADING_COPY } from '../../loading/BrowseLoadingText';
import { Pressable, ScrollView, View } from 'react-native';
import { ScreenStatusBar as StatusBar } from '../../../../components/ScreenStatusBar';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../../navigation/types';
import { CategoryDetailHeader } from '../../../category-detail/components/CategoryDetailHeader';
import { GroceryProductTile } from '../components/GroceryProductTile';
import { KITCHEN_PREVIEW_PRODUCTS } from '../kitchen-essentials/previewProducts';
import { useLocalPantryBrands } from './useLocalPantryBrands';

type Props = NativeStackScreenProps<AppStackParamList, 'LocalPantryBrand'>;

export function LocalBrandScreen({ navigation, route }: Props) {
  useLanguageRender();
  const { brands, previewOnly, hasLocation, isLoading, isError, retry } = useLocalPantryBrands();
  const brand = brands.find((item) => item.id === route.params.brandId);

  return (
    <View className="flex-1 bg-white pt-safe">
      <StatusBar style="dark" />
      <CategoryDetailHeader title={brand?.name ?? 'Local pantry brand'} onBack={() => navigation.goBack()} onSearch={() => navigation.navigate('Search')} />
      {brand ? (
        <ScrollView contentContainerClassName="px-5 pb-10 pt-3">
          <View className="overflow-hidden rounded-[28px] p-6" style={{ backgroundColor: brand.tint }}>
            <Text className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: brand.accent }}>{previewOnly ? translateUI("ui.6558e4d553d16551", undefined, "Concept brand · Design preview") : translateUI("ui.3496dcaf645f2454", undefined, "Verified local pantry brand")}</Text>
            <View className="mt-5 h-20 w-20 items-center justify-center rounded-full bg-white/75"><Text className="text-[28px] font-bold" style={{ color: brand.accent }}>{brand.monogram}</Text></View>
            <Text className="mt-4 text-[28px] font-bold tracking-tight text-ink">{brand.name}</Text>
            <Text className="mt-1 text-sm font-semibold" style={{ color: brand.accent }}>{brand.category}</Text>
            <Text className="mt-4 text-sm leading-6 text-ink/65">{brand.story}</Text>
            <Text className="mt-3 text-xs text-ink/50">{brand.origin}</Text>
          </View>
          <Text className="mb-4 mt-7 text-[18px] font-bold text-ink">{previewOnly ? translateUI("ui.99c309a28f99ddcf", undefined, "A taste of the layout") : translateUI("ui.5e48929a30f339bf", undefined, "Shop this brand")}</Text>
          {previewOnly && <Text className="mb-4 text-xs leading-5 text-ink/50">{translateUI("ui.f352b2831b19ce98", undefined, "These sample products demonstrate the layout. They are not products from this concept brand and cannot be purchased.")}</Text>}
          <View className="-mx-1 flex-row flex-wrap gap-y-5">
            {(previewOnly ? KITCHEN_PREVIEW_PRODUCTS : brand.products).map((product) => (
              <View key={product.id} className="w-1/2 px-1"><GroceryProductTile product={product} previewOnly={previewOnly} /></View>
            ))}
          </View>
        </ScrollView>
      ) : (
        <View className="flex-1 items-center justify-center gap-4 px-6">
          {!hasLocation ? <Pressable accessibilityRole="button" onPress={() => navigation.navigate('SelectLocation')} className="min-h-11 justify-center rounded-full bg-primary px-5"><Text className="font-semibold text-white">{translateUI("ui.83bbbb83cfbe9867", undefined, "Choose location")}</Text></Pressable> : isLoading ? <BrowseLoadingText message={BROWSE_LOADING_COPY.grocery} /> : isError ? <Pressable accessibilityRole="button" onPress={retry} className="min-h-11 justify-center rounded-full bg-primary px-5"><Text className="font-semibold text-white">{translateUI("ui.d8b8392e2c542950", undefined, "Try again")}</Text></Pressable> : <Text className="text-center text-sm text-ink/60">{translateUI("ui.03e2233df0abb87d", undefined, "This brand has no available pantry products at your address right now.")}</Text>}
        </View>
      )}
    </View>
  );
}
