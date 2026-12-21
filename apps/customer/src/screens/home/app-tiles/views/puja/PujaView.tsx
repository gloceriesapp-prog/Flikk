import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { ProductCard } from '../../../products/ProductCard';
import { ProductTitleLayout } from '../../../products/ProductTitleLayout';
import { SectionSkeleton } from '../../../loading/SectionSkeleton';
import { PujaCarousel } from './PujaCarousel';
import { TileSectionTitle } from '../shared/TileSectionTitle';
import { PUJA_PALETTES, pujaCards } from './pujaCards';
import { usePujaProducts } from './usePujaProducts';
import { useVerticalConfig } from '../../useVerticals';

// Mallige & Puja, shown on Home in place: sliding cards (flowers, puja
// essentials, a poster) whose colour the header follows, then every nearby
// item three to a row.
export function PujaView() {
  const { hero } = useVerticalConfig('puja');
  const { products, isPending, isError, refetch } = usePujaProducts();
  const cards = useMemo(() => pujaCards(products), [products]);
  const [tint, setTint] = useState<string>(PUJA_PALETTES.jasmine.header);
  return <ProductTitleLayout products={products}><View className="pb-10">
    <PujaCarousel cards={cards} tint={tint} onTint={setTint} />
    {products.length ? <TileSectionTitle subtitle={hero.body ?? 'From shops near you'}>{hero.title ?? 'All puja items'}</TileSectionTitle> : null}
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
