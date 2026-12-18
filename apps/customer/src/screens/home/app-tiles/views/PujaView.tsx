import { Pressable, View } from 'react-native';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../features/language/translate';
import { ProductCard } from '../../products/ProductCard';
import { ProductTitleLayout } from '../../products/ProductTitleLayout';
import { SectionSkeleton } from '../../loading/SectionSkeleton';
import { TileHero } from './TileHero';
import { usePujaProducts } from './usePujaProducts';

// Mallige & Puja, shown on Home in place: a banner, then every nearby
// jasmine, flower and puja item three to a row.
export function PujaView() {
  const { products, isPending, isError, refetch } = usePujaProducts();
  return <ProductTitleLayout products={products}><View className="pb-10">
    <TileHero colors={['#9C2F5E', '#D9772B']} pill="Morning fresh" title="Mallige & Puja" subtitle="Fresh mallige, flowers, agarbatti and puja needs from shops near you." />
    {isPending && !products.length ? <SectionSkeleton />
      : products.length ? <View className="mx-1 mt-4 flex-row flex-wrap gap-y-5">
        {products.map(product => <View key={product.id} className="px-1" style={{ width: '33.333333%' }}><ProductCard product={product} widthClassName="w-full" /></View>)}
      </View>
      : <View className="items-center gap-3 px-6 py-10">
        <Text className="text-center text-sm text-ink/60">{translateCopy(isError ? 'We couldn’t load puja items. Please try again.' : 'No mallige or puja items nearby right now.')}</Text>
        {isError ? <Pressable onPress={refetch} className="rounded-xl bg-primary px-5 py-3"><Text className="font-semibold text-white">{translateCopy('Try again')}</Text></Pressable> : null}
      </View>}
  </View></ProductTitleLayout>;
}
