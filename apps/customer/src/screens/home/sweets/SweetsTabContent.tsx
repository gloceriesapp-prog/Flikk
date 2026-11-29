import { Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../navigation/types';
import { mapApiProduct } from '../../../api/products';
import { useNearbyGroceryInventory } from '../groceries/useNearbyGroceryInventory';
import { selectBalancedProducts } from '../groceries/selectBalancedProducts';
import { findRegionalCategory } from '../regional/shop-by-category/data';
import { ProductCard } from '../products/ProductCard';
import { SectionSkeleton } from '../loading/SectionSkeleton';

const SWEET_GROUPS = findRegionalCategory('sweets')!.groups;

export function SweetsTabContent() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { visibleProducts, hasLocation, isLoading, isError, retry } = useNearbyGroceryInventory();
  const products = selectBalancedProducts(visibleProducts, SWEET_GROUPS, visibleProducts.length).map(mapApiProduct);
  return <View className="px-4 pb-6 pt-4">
    <Text className="mb-4 text-[20px] font-bold text-ink">Sweets</Text>
    {!hasLocation ? <View className="items-center gap-3 py-8">
      <Text className="text-center text-sm text-ink/60">Choose your delivery address to browse nearby sweets.</Text>
      <Pressable onPress={() => navigation.navigate('SelectLocation')} className="rounded-xl bg-primary px-5 py-3"><Text className="font-semibold text-white">Choose location</Text></Pressable>
    </View> : isLoading ? <SectionSkeleton /> : products.length ? <View className="flex-row flex-wrap justify-between gap-y-5">
      {products.map(product => <ProductCard key={product.id} product={product} widthClassName="w-[31.5%]" />)}
    </View> : <View className="items-center gap-3 py-8">
      <Text className="text-center text-sm text-ink/60">{isError ? 'We couldn’t load sweets from nearby shops.' : 'No sweets available nearby right now.'}</Text>
      {isError && <Pressable onPress={retry} className="rounded-xl bg-primary px-5 py-3"><Text className="font-semibold text-white">Try again</Text></Pressable>}
    </View>}
  </View>;
}
