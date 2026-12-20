import { resolveManagedGroup } from './resolveManagedGroup';
import { DesignedProductBand } from './DesignedProductBand';
import { freshSectionBand } from '../../../../../../packages/home-content/freshCatalogueBands.js';
import { FreshCatalogueBand } from '../fresh/components/FreshCatalogueBand';
import { BrandFooter } from '../../../components/BrandFooter';
import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { Fragment, memo, useMemo, useState } from 'react';
import type { HomeBrowseItem } from '../browse/homeBrowseTypes';
import { ScrollView, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../navigation/types';
import { SectionHeadingScope } from '../section-heading/SectionHeadingScope';
import { SectionTitle } from '../components/SectionTitle';
import { SeeAllProductsButton } from '../groceries/components/SeeAllProductsButton';
import { GroceryStorePreviewCard } from '../groceries/shops-you-know/GroceryStorePreviewCard';
import { RegionalShopCard } from '../regional/nearby-shops/RegionalShopCard';
import { useNearbyGroceryInventory } from '../groceries/useNearbyGroceryInventory';
import { useHomeContent } from './useHomeContent';
import {
  orderSectionProducts,
  type ResolvedSectionStyle,
  selectContentProducts,
  type HomeContentKey,
  type HomeContentSection,
} from './contracts';
import { sectionPreviewImages } from './sectionPreviewImages';
import { ContentState } from './ContentState';
import { ContentImage } from './ContentImage';
import { ContentHeroHeader } from './ContentHeroHeader';
import { ContentProducts } from './ContentProducts';
import { ContentPopularBrands } from './ContentPopularBrands';
import { ContentTiles } from './ContentTiles';
import { mapContentProduct } from './productMapping';
import { HomeGrownBackground } from '../fresh/home-grown-nearby/HomeGrownBackground';
import { FestivalFeatureCards } from '../festival/components/FestivalFeatureCards';
import { CHRISTMAS_CARDS_ID, withChristmasCards } from './contracts';
import { FestivalPicksSection } from '../festival/picks/FestivalPicksSection';
import { BROWSE_LOADING_COPY } from '../loading/BrowseLoadingText';
import { FreshProduceTabs } from '../fresh/components/FreshProduceTabs';
import { FRESH_EMPTY_COPY, freshChoiceItemCount, freshChoiceProducts, partitionFreshSections, type FreshProduceMode } from '../fresh/freshProduceSections';
import { PromoCarousel } from '../promo-carousel/PromoCarousel';
import { buildFreshPromoCards } from '../fresh/freshPromoCards';
import { buildMeatPromoCards, meatCarouselPosition } from '../meat/meatPromoCards';
import { HomeGroceryCategories } from '../groceries/shop-by-category/HomeGroceryCategories';
import { MeatCategoryTiles, MeatTrustCards } from '../meat/MeatIntro';

// Keep the published Egg Basket shelf at the same product-card size as the
// other Non Veg grids. Use its stable identity so Admin title edits still work.
const EGG_BASKET_SECTION_ID = 'section-80688108-ac12-43ba-9ab2-247e40182db0';
type Inventory = ReturnType<typeof useNearbyGroceryInventory>;
const ManagedSection = memo(function ManagedSection({
  tabKey,
  section,
  inventory,
  resolved,
}: {
  tabKey: HomeContentKey;
  section: HomeContentSection;
  inventory: Inventory;
  resolved?: ResolvedSectionStyle;
}) {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const productSection = tabKey === 'meat' && section.id === EGG_BASKET_SECTION_ID && section.layout === 'grid'
    ? { ...section, columns: 3 as const }
    : section;
  const products = useMemo(() => {
    const rows = selectContentProducts(inventory.visibleProducts, section.selection);
    return (resolved ? orderSectionProducts(rows) : rows).map(mapContentProduct);
  }, [inventory.visibleProducts, section.selection, resolved]);
  if (section.kind === 'brands') return <ContentPopularBrands section={section} tabKey={tabKey} />;
  // Every tab uses Grocery's shelf rules: show up to the admin limit, and
  // offer See all only when there are more products than that.
  const hasMoreProducts = products.length > section.limit;
  const previewProducts = products.slice(0, section.limit);
  const openCollection = (itemId?: string) =>
    navigation.navigate('HomeContentCollection', { tabKey, sectionId: section.id, itemId });
  const items = section.items.filter(
    (item) =>
      item.enabled &&
      (!section.hideWhenEmpty ||
        !inventory.hasLocation ||
        inventory.isLoading ||
        inventory.isError ||
        selectContentProducts(inventory.visibleProducts, item.selection, 1).length > 0),
  );
  const shops =
    section.kind === 'stores'
      ? inventory.inventory
          .map(({ store, products: stock }) => ({
            ...store,
            products: selectContentProducts(stock, section.selection, 3).map(mapContentProduct),
          }))
          .filter((store) => store.products.length > 0)
          .slice(0, section.limit)
      : [];
  const hasItems =
    section.kind === 'stores'
      ? shops.length > 0
      : section.kind === 'categories'
        ? items.length > 0
        : products.length > 0;
  if (
    section.hideWhenEmpty &&
    section.kind !== 'footer' &&
    section.kind !== 'festival' &&
    !(section.kind === 'banner' && section.imageUrl) &&
    !hasItems &&
    !inventory.isLoading &&
    !inventory.isError &&
    inventory.hasLocation
  )
    return null;
  if (tabKey === 'festivals' && section.id === CHRISTMAS_CARDS_ID && section.kind === 'categories') return <FestivalFeatureCards section={{ ...section, items }} onOpen={item => openCollection(item.id)} />;
  if (section.kind === 'footer')
    return (
      <View
        className="mt-8 px-6 pb-44 pt-10"
        style={{ backgroundColor: section.backgroundColor || undefined }}
      >
        <Text className="text-5xl font-semibold tracking-tight text-ink/10">{section.title}</Text>
        {section.subtitle && (
          <Text className="mt-2 text-sm font-medium text-ink/50">{section.subtitle}</Text>
        )}
      </View>
    );
  // Festival: an optional admin-set banner image + title over the one shared
  // global Festival Section shelf (festival_sections → /home/festival-section).
  // Products are managed on the admin "Festival products" page, not per-section;
  // FestivalPicksSection self-hides when no festival is active, so the whole
  // block collapses cleanly when there's nothing to show.
  if (section.kind === 'festival')
    return (
      <View className="mb-4 mt-6" style={{ backgroundColor: section.backgroundColor || undefined }}>
        {section.imageUrl ? (
          <View className="mx-5 mb-1 overflow-hidden rounded-[28px]">
            <ContentImage section={section} />
          </View>
        ) : null}
        <FestivalPicksSection title={section.title || undefined} />
      </View>
    );
  const heading =
    section.title || section.subtitle ? (
      (tabKey === 'fresh' && section.style === undefined && freshSectionBand(section.id) ? <FreshCatalogueBand band={freshSectionBand(section.id)!} title={section.title} subtitle={section.subtitle} onSeeAll={hasMoreProducts ? () => openCollection() : undefined} /> : <SectionTitle subtitle={section.subtitle} onSeeAll={hasItems && (section.kind === 'products' ? hasMoreProducts : ['categories', 'stores'].includes(section.kind)) ? () => openCollection() : undefined}>{section.title}</SectionTitle>)
    ) : null;
  const state = (
    <ContentState
      {...inventory}
      emptyMessage={
        section.kind === 'stores'
          ? 'No nearby shops have these products available right now.'
          : 'No available products nearby right now.'
      }
    />
  );
  const productShelf = ['products', 'hero'].includes(section.kind);
  const bottomProductAction = productShelf && hasMoreProducts;
  const button = (productShelf ? bottomProductAction : section.kind === 'banner' && section.buttonEnabled && hasMoreProducts) ? (
    <View className="px-5">
      <SeeAllProductsButton
        products={previewProducts}
        sectionTitle={section.title || 'products'}
        label={bottomProductAction ? 'See all' : section.buttonLabel}
        avatarCount={section.showProductImages === false ? 0 : section.kind === 'hero' ? 2 : 3}
        onPress={() => openCollection()}
      />
    </View>
  ) : null;
  if (section.kind === 'banner')
    return (
      <View className="mx-5 mb-4 mt-6 items-center">
        <View
          className="w-full overflow-hidden rounded-t-[28px]"
          style={{ maxWidth: 420, backgroundColor: section.backgroundColor || '#FFFFFF' }}
        >
          <ContentImage
            section={section}
            naturalAspectRatio={tabKey === 'regional' && section.id === 'regional-brand-banner'}
          />
          {(heading || button) && (
            <View className="py-5">
              {heading}
              {button}
            </View>
          )}
        </View>
      </View>
    );
  if (section.kind === 'products' && section.style === 'band') {
    return <DesignedProductBand section={section} productCount={products.length} onSeeAll={hasMoreProducts ? () => openCollection() : undefined}>
      {products.length ? <ContentProducts products={previewProducts} section={productSection} /> : state}
    </DesignedProductBand>;
  }
  if (section.kind === 'hero')
    return (
      <View
        className="relative mb-4 mt-6 overflow-hidden pb-6"
        style={{ backgroundColor: section.backgroundColor || '#FFFFFF' }}
      >
        {section.id === 'home-grown-nearby' && (
          <HomeGrownBackground color={section.backgroundColor || '#FFFFFF'} />
        )}
        <ContentHeroHeader section={section} onSeeAll={hasMoreProducts ? () => openCollection() : undefined} />
        {products.length ? <ContentProducts products={previewProducts} section={productSection} /> : state}
        {button}
      </View>
    );
  return (
    <View className={section.kind === 'categories' ? (tabKey === 'grocery' ? 'pt-3' : 'pt-8') : 'mb-4 pt-6'} style={{ backgroundColor: section.backgroundColor || undefined }}>
      {heading}
      {section.kind === 'products' && (
        <>
          {products.length ? <ContentProducts products={previewProducts} section={productSection} /> : state}
          {button}
        </>
      )}
      {section.kind === 'categories' && (
        <>
          {items.length ? (
            <ContentTiles
              tabKey={tabKey}
              featuredCategories={tabKey === 'grocery' && section.kind === 'categories'}
              freshCategories={(tabKey === 'fresh' || tabKey === 'regional') && section.kind === 'categories'}
              fullImageCategories={tabKey === 'regional' && section.kind === 'categories'}
              archedCategories={tabKey === 'meat' && section.kind === 'categories'}
              section={{ ...section, items }}
              products={inventory.visibleProducts}
              onOpen={(item) => openCollection(item.id)}
            />
          ) : (
            state
          )}
          {button}
        </>
      )}
      {section.kind === 'stores' &&
        (shops.length ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="items-start gap-3 px-5 pb-2"
            snapToInterval={320}
            snapToAlignment="start"
            decelerationRate="fast"
          >
            {shops.map((store) => {
              const onOpen = () =>
                navigation.navigate('StoreDetail', { storeId: store.id, storeName: store.name });
              return tabKey === 'regional' ? (
                <RegionalShopCard
                  key={store.id}
                  {...store}
                  buttonLabel={section.buttonLabel}
                  showButton={section.buttonEnabled}
                  onOpen={onOpen}
                />
              ) : (
                <GroceryStorePreviewCard
                  key={store.id}
                  store={store}
                  onOpen={onOpen}
                  buttonLabel={section.buttonLabel}
                  showButton={section.buttonEnabled}
                />
              );
            })}
          </ScrollView>
        ) : (
          state
        ))}
    </View>
  );
});

// Home's outer FlatList consumes these rows directly. Dedicated pages can
// render the same rows inside their own scroller without nesting vertical lists.
const NO_POSTERS: { id: string; imageUrl: string }[] = [];
export function useManagedHomeSectionItems(tabKey: HomeContentKey, posters: { id: string; imageUrl: string }[] = NO_POSTERS): HomeBrowseItem[] {
  const { data, isPending, isError, refetch } = useHomeContent();
  const record = data?.find(row => row.tabKey === tabKey);
  const inventory = useNearbyGroceryInventory(tabKey, Boolean(record?.content.enabled));
  const [freshMode, setFreshMode] = useState<FreshProduceMode>('everyday');
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  return useMemo(() => {
    if (!record) return [{ key: 'content-state', node: <View className="pt-8"><ContentState
      isLoading={isPending} isError={isError} retry={() => void refetch()}
      emptyMessage="This tab is not available right now."
      loadingMessage={BROWSE_LOADING_COPY[tabKey as keyof typeof BROWSE_LOADING_COPY] ?? BROWSE_LOADING_COPY.all} /></View> }];
    if (!record.content.enabled) return [];
    // Published artwork/categories do not depend on shop inventory. Render
    // their rows immediately; each product shelf owns its loading state and
    // can reveal products as the first shop responds.
    const content = record.content;
    const row = (section: HomeContentSection, resolved?: ResolvedSectionStyle): HomeBrowseItem => ({ key: section.id,
      getImageUrls: () => sectionPreviewImages(section, inventory.visibleProducts),
      node: <SectionHeadingScope scope={tabKey} id={section.id} actionPlacement="heading"><ManagedSection tabKey={tabKey} section={resolved ? { ...section, ...(section.style ? { style: resolved.style } : {}) } : section} resolved={resolved} inventory={inventory} /></SectionHeadingScope> });
    if (tabKey === 'fresh') {
      const sections = partitionFreshSections(content.sections);
      const stockReady = inventory.hasLocation && !inventory.isLoading && !(inventory.isError && !inventory.visibleProducts.length);
      const selected = resolveManagedGroup(sections[freshMode], inventory.visibleProducts, stockReady);
      // Shown under each choice title once nearby stock is known. One shop
      // failing to load still leaves the others' products to count.
      const counts = inventory.hasLocation && !inventory.isLoading && !(inventory.isError && !inventory.visibleProducts.length)
        ? { everyday: freshChoiceItemCount(sections.everyday, inventory.visibleProducts),
          fruits: freshChoiceItemCount(sections.fruits, inventory.visibleProducts),
          village: freshChoiceItemCount(sections.village, inventory.visibleProducts) }
        : undefined;
      const promoCards = buildFreshPromoCards(posters, stockReady ? {
        everyday: freshChoiceProducts(sections.everyday, inventory.visibleProducts),
        fruits: freshChoiceProducts(sections.fruits, inventory.visibleProducts),
        village: freshChoiceProducts(sections.village, inventory.visibleProducts),
      } : {});
      return [
        ...(promoCards.length ? [{ key: 'fresh-promo-carousel', getImageUrls: () => promoCards.flatMap(card => card.kind === 'poster' ? [card.imageUrl] : card.imageUrls),
          node: <PromoCarousel cards={promoCards} onOrder={card => { if (card.kind === 'group') setFreshMode(card.target as FreshProduceMode); }} /> }] : []),
        ...sections.intro.map(section => row(section)),
        { key: 'fresh-produce-tabs', node: <FreshProduceTabs value={freshMode} onChange={setFreshMode} titles={content.freshTabs} images={content.freshTabImages} counts={counts} /> },
        ...(selected.length ? selected.map(item => row(item.section, item)) : [{ key: 'fresh-empty', node: <View className="px-5 py-8"><Text className="text-center text-[14px] leading-[21px] text-ink/60">{FRESH_EMPTY_COPY[freshMode]}</Text></View> }]),
        ...sections.footer.map(section => row(section)),
        ...(!sections.footer.length ? [{ key: 'footer-space', node: <View className="h-44" /> }] : []),
      ];
    }
    const sections = (tabKey === 'festivals' ? withChristmasCards(content.sections) : content.sections).filter(section => section.enabled);
    if (tabKey === 'meat') {
      const shelves = resolveManagedGroup(sections.filter(section => section.kind !== 'footer'), inventory.visibleProducts, inventory.hasLocation && !inventory.isLoading && !(inventory.isError && !inventory.visibleProducts.length)).map(item => ({ title: item.section.title, row: row(item.section, item) }));
      const promoCards = buildMeatPromoCards(sections, inventory.visibleProducts);
      const at = meatCarouselPosition(shelves.map(shelf => shelf.title));
      const carousel: HomeBrowseItem[] = promoCards.length ? [{ key: 'meat-promo-carousel', getImageUrls: () => promoCards.flatMap(card => card.kind === 'poster' ? [card.imageUrl] : card.imageUrls),
        node: <PromoCarousel cards={promoCards} onOrder={card => { if (card.kind === 'group') navigation.navigate('HomeContentCollection', { tabKey, sectionId: card.target }); }} /> }] : [];
      return [
        { key: 'meat-category-tiles', node: <MeatCategoryTiles /> },
        { key: 'meat-trust-cards', node: <MeatTrustCards /> },
        ...shelves.slice(0, at).map(shelf => shelf.row), ...carousel, ...shelves.slice(at).map(shelf => shelf.row),
        { key: 'meat-brand-footer', node: <BrandFooter /> },
      ];
    }
    if (tabKey === 'grocery') {
      // The live category cards replace admin's categories section in place
      // (its items still used placeholder photos), or lead the tab without one.
      const cards = { key: 'grocery-categories', node: <HomeGroceryCategories /> };
      const rows = sections.map(section => section.kind === 'categories' ? cards : row(section));
      return [...(sections.some(section => section.kind === 'categories') ? [] : [cards]),
        ...rows.filter((item, index) => item !== cards || rows.indexOf(cards) === index),
        ...(!sections.some(section => section.kind === 'footer') ? [{ key: 'footer-space', node: <View className="h-44" /> }] : [])];
    }
    return [...sections.map(section => row(section)), ...(!sections.some(section => section.kind === 'footer') ? [{ key: 'footer-space', node: <View className="h-44" /> }] : [])];
  }, [record, inventory, tabKey, freshMode, isPending, isError, refetch, posters, navigation]);
}

export function ManagedHomeTab({ tabKey }: { tabKey: HomeContentKey }) {
  const items = useManagedHomeSectionItems(tabKey);
  return <View>{items.map(item => <Fragment key={item.key}>{item.node}</Fragment>)}</View>;
}
