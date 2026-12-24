import { SectionHeadingScope } from '../section-heading/SectionHeadingScope';
import { selectSweetsShelf, type SweetsShelf } from './catalogue/shelves';
import { SweetsCatalogueContext } from './catalogue/SweetsCatalogue';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { Fragment, useMemo, useState } from 'react';
import type { HomeBrowseItem } from '../browse/homeBrowseTypes';
import type { SweetsCollection } from './collection-tabs/data';
import { categoryStartingPrices } from './categoryStartingPrices';
import { SweetDelightsSection } from './sweet-delights/SweetDelightsSection';
import { SweetsCollectionSection } from './collection-tabs/SweetsCollectionSection';
import { BrandFooter } from '../../../components/BrandFooter';
import { TopFiveSection } from './top-five/TopFiveSection';
import { BurfiBoxSection } from './burfi-box/BurfiBoxSection';
import { CrunchCornerSection } from './crunch-corner/CrunchCornerSection';
import { KolkataCoolerSection } from './kolkata-cooler/KolkataCoolerSection';
import { LadduFavouritesSection } from './laddu-favourites/LadduFavouritesSection';
import { JalebiJunctionSection } from './jalebi-junction/JalebiJunctionSection';
import { SweetFavouritesSection } from './sweet-favourites/SweetFavouritesSection';
import { KajuRoyaleSection } from './kaju-royale/KajuRoyaleSection';
import { SweetsWelcomeHeader } from './components/SweetsWelcomeHeader';
import { SweetsCategoryGrid } from './components/SweetsCategoryGrid';
import {
  matchesSweetsCategory,
  SWEETS_CATEGORIES,
  type SweetsCategoryId,
} from './sweetsCategories';
import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../navigation/types';
import { mapApiProduct } from '../../../api/products';
import { useSweetsCatalogue } from './catalogue/useSweetsCatalogue';
import { ProductCard } from '../products/ProductCard';
import { SectionSkeleton } from '../loading/SectionSkeleton';

export function useSweetsSectionItems({
  bannerImageUrl,
  categoryImageUrl,
}: { bannerImageUrl?: string | null; categoryImageUrl?: string } = {}) {
  useLanguageRender();
  const [selected, setSelected] = useState<SweetsCategoryId | null>(null);
  const [collection, setCollection] = useState<SweetsCollection>('picks');
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { visibleProducts, hasLocation, isLoading, isError, retry } = useSweetsCatalogue();
  const sweetsProducts = useMemo(() => hasLocation ? visibleProducts.map(mapApiProduct) : [], [hasLocation, visibleProducts]);
  const products = sweetsProducts.filter((product) =>
    matchesSweetsCategory(selected, product.name),
  );
  const startingPrices =
    hasLocation && !isLoading && !isError ? categoryStartingPrices(sweetsProducts) : {};
  const title = SWEETS_CATEGORIES.find((category) => category.id === selected)?.title;
  const items: HomeBrowseItem[] = [
    { key: 'sweets-welcome', getImageUrls: () => [bannerImageUrl, categoryImageUrl].filter((uri): uri is string => Boolean(uri)), node: <SweetsWelcomeHeader imageUrl={bannerImageUrl} iconUrl={categoryImageUrl} /> },
    { key: 'sweet-delights', getImageUrls: () => sweetsProducts.slice(0, 9).flatMap(p => p.imageUrl ? [p.imageUrl] : []), node: <SweetDelightsSection imageUrl={categoryImageUrl} /> },
    { key: 'sweets-collections', node: <SweetsCollectionSection value={collection} onChange={setCollection} /> },
    { key: 'sweets-categories', getImageUrls: () => sweetsProducts.slice(0, 9).flatMap(p => p.imageUrl ? [p.imageUrl] : []), node: <SweetsCategoryGrid selected={selected} onSelect={setSelected} placeholderImageUrl={categoryImageUrl} imageUrls={Object.fromEntries(SWEETS_CATEGORIES.map(category => [category.id, sweetsProducts.find(p => category.pattern.test(p.name))?.imageUrl]))} startingPrices={startingPrices} /> },
    { key: 'kaju-royale', node: <KajuRoyaleSection /> },
    { key: 'sweet-favourites', getImageUrls: () => sweetsProducts.slice(0, 9).flatMap(p => p.imageUrl ? [p.imageUrl] : []), node: <SweetFavouritesSection imageUrl={categoryImageUrl} /> },
    { key: 'jalebi-junction', node: <JalebiJunctionSection /> },
    { key: 'laddu-favourites', node: <LadduFavouritesSection /> },
    { key: 'kolkata-cooler', node: <KolkataCoolerSection /> },
    { key: 'crunch-corner', node: <CrunchCornerSection /> },
    { key: 'burfi-box', node: <BurfiBoxSection /> },
    { key: 'top-five', node: <TopFiveSection /> },
    { key: 'sweets-stock', getImageUrls: () => products.slice(0, 9).flatMap(product => product.imageUrl ? [product.imageUrl] : []), node: (
      <View className="px-4">
        <Text className="mb-4 text-[20px] font-bold text-ink">
          {title ?? translateUI('ui.67a69d9b529126f0', undefined, 'Sweets')}
        </Text>
        {!hasLocation ? (
          <View className="items-center gap-3 py-8">
            <Text className="text-center text-sm text-ink/60">
              {translateUI(
                'ui.ba6763e32b111c55',
                undefined,
                'Choose your delivery address to browse nearby sweets.',
              )}
            </Text>
            <Pressable
              onPress={() => navigation.navigate('SelectLocation')}
              className="rounded-xl bg-primary px-5 py-3"
            >
              <Text className="font-semibold text-white">
                {translateUI('ui.83bbbb83cfbe9867', undefined, 'Choose location')}
              </Text>
            </Pressable>
          </View>
        ) : isLoading ? (
          <SectionSkeleton />
) : products.length ? null : (
          <View className="items-center gap-3 py-8">
            <Text className="text-center text-sm text-ink/60">
              {isError
                ? translateUI(
                    'ui.4aab543ae2f2be14',
                    undefined,
                    'We couldn’t load sweets from nearby shops.',
                  )
                : translateUI(
                    'ui.8d2267f8c8b49ffe',
                    undefined,
                    'No sweets available nearby right now.',
                  )}
            </Text>
            {isError && (
              <Pressable onPress={retry} className="rounded-xl bg-primary px-5 py-3">
                <Text className="font-semibold text-white">
                  {translateUI('ui.d8b8392e2c542950', undefined, 'Try again')}
                </Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
    ) },
    { key: 'sweets-brand-footer', node: <BrandFooter /> },
  ];
  // Keep the catalogue grid virtualised by row: a single 104-card View would
  // mount and request every photograph together as soon as it enters the window.
  if (hasLocation && !isLoading && products.length) {
    const stockIndex = items.findIndex(item => item.key === 'sweets-stock');
    const rows: HomeBrowseItem[] = [];
    for (let start = 0; start < products.length; start += 3) {
      const row = products.slice(start, start + 3);
      rows.push({ key: `sweets-stock-row-${row[0].id}`,
        getImageUrls: () => row.flatMap(product => product.imageUrl ? [product.imageUrl] : []),
        node: <View testID={`sweets-stock-row-${row[0].id}`} className="flex-row justify-between px-4" style={{paddingBottom:20}}>
          {row.map(product => <ProductCard key={product.id} product={product} widthClassName="w-[31.5%]" />)}
        </View> });
    }
    items.splice(stockIndex + 1, 0, ...rows);
  }
  const shelfImages: Record<string, SweetsShelf> = { 'kaju-royale':'kaju','jalebi-junction':'jalebi','laddu-favourites':'laddu','kolkata-cooler':'bengali','crunch-corner':'namkeen','burfi-box':'burfi','top-five':'top','sweets-collections':collection };
  return items.map(item => ({ ...item, getImageUrls: item.getImageUrls ?? (() => shelfImages[item.key] ? selectSweetsShelf(sweetsProducts,shelfImages[item.key],6).flatMap(p => p.imageUrl ? [p.imageUrl] : []) : []), node: <SweetsCatalogueContext.Provider value={sweetsProducts}><SectionHeadingScope scope="sweets" id={item.key}>{item.node}</SectionHeadingScope></SweetsCatalogueContext.Provider> }));
}

// Dedicated-page entry point shares the same section definitions as Home.
export function SweetsTabContent(props: { bannerImageUrl?: string | null; categoryImageUrl?: string } = {}) {
  const items = useSweetsSectionItems(props);
  return <View className="bg-white">{items.map(item => <Fragment key={item.key}>{item.node}</Fragment>)}</View>;
}
