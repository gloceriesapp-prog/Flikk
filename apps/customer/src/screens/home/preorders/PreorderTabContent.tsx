import { ProductTitleLayout } from '../products/ProductTitleLayout';
import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
// Pre-order catalogue: every product open for booking near the
// pin, three to a row under the pre-order banner.
import { Pressable, View } from 'react-native';
import { DEFAULT_PREORDER_BANNER } from '../../../../../../packages/home-content/sectionLayout.js';
import { AppImage } from '../../../components/AppImage';
import { ProductCard } from '../products/ProductCard';
import { SectionSkeleton } from '../loading/SectionSkeleton';
import { useLocationStore } from '../../../store/useLocationStore';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../navigation/types';
import { usePreorders } from './usePreorders';
import { openPreorderProducts } from './openPreorders';
import { PREORDER_BACKGROUND } from './PreorderSection';

// `banner` off when the page already has its own hero (Pre order tile view).
export function PreorderTabContent({ banner = true }: { banner?: boolean }) {
  useLanguageRender();
  const { data, isPending, isError, refetch } = usePreorders();
  const location = useLocationStore(state => state.location);
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const products = openPreorderProducts(data);
  return (
    <ProductTitleLayout products={products}><View className="pb-6 pt-4">
      {banner && <View className="mx-4 overflow-hidden rounded-3xl" style={{ backgroundColor: PREORDER_BACKGROUND }}>
        <AppImage source={{ uri: DEFAULT_PREORDER_BANNER }} style={{ width: '100%', aspectRatio: 3.4 }} resizeMode="cover" accessibilityLabel={translateUI("ui.c1e1d1a98b4adc2d", undefined, "Pre-order now")} />
      </View>}
      {!location ? <View className="items-center gap-3 px-6 py-10">
        <Text className="text-center text-sm text-ink/60">{translateUI("ui.ddaac7735782a0a9", undefined, "Choose your delivery address to see available pre-orders.")}</Text>
        <Pressable onPress={() => navigation.navigate('SelectLocation')} className="rounded-xl bg-primary px-5 py-3"><Text className="font-semibold text-white">{translateUI("ui.83bbbb83cfbe9867", undefined, "Choose location")}</Text></Pressable>
      </View> : isError ? <View className="items-center gap-3 px-6 py-10">
        <Text className="text-center text-sm text-ink/60">{translateUI("ui.09b6eac6313afb66", undefined, "We couldn’t load pre-orders. Please try again.")}</Text>
        <Pressable onPress={() => void refetch()} className="rounded-xl bg-primary px-5 py-3"><Text className="font-semibold text-white">{translateUI("ui.d8b8392e2c542950", undefined, "Try again")}</Text></Pressable>
      </View> : isPending ? <SectionSkeleton /> : products.length ? (
        <View className="mx-1 mt-4 flex-row flex-wrap gap-y-5">
          {products.map((product) => <View key={product.id} className="px-1" style={{ width: '33.333333%' }}><ProductCard product={product} widthClassName="w-full" /></View>)}
        </View>
      ) : (
        <View className="items-center px-8 py-12">
          <Text className="text-center text-[17px] font-bold text-ink">{translateUI("ui.0d01228a08fab671", undefined, "No pre-orders open right now")}</Text>
          <Text className="mt-1 text-center text-[14px] font-medium text-ink/55">{translateUI("ui.07a2f95e02b87e2c", undefined, "Shops near you will list book-ahead items here.")}</Text>
        </View>
      )}
    </View></ProductTitleLayout>
  );
}
