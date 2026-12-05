import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { View } from 'react-native';
import { AppImage } from '../../../../components/AppImage';
import { SectionTitle } from '../../components/SectionTitle';
import { HomeProductCollectionButton } from '../../components/HomeSectionButton';
import { ProductSection } from '../../products/ProductSection';
import type { Product } from '../../products/types';
import { homePreviewLimit } from '../../../../../../../packages/home-content/sectionLayout.js';
import { selectCardPageProducts, type CardPageSection } from '../../../../../../../packages/today-grid/cardPage.js';

export function CardPageSectionView({ section, products, pageProducts }: {
  section: CardPageSection; products: Product[]; pageProducts: Product[];
}) {
  useLanguageRender();
  if (!section.enabled) return null;
  const heading = section.title || 'Explore products';
  if (section.kind === 'products') {
    const items = selectCardPageProducts(section, products, pageProducts);
    if (!items.length) return null;
    const preview = items.slice(0, homePreviewLimit(section.layout));
    return <View style={{ backgroundColor: section.backgroundColor ?? undefined }}>
      <ProductSection title={heading} subtitle={section.subtitle} products={preview} layout={section.layout} />
      <HomeProductCollectionButton title={heading} label={translateUI("ui.441f92dae8595af2", undefined, "Explore products")} products={items} preview={preview} />
    </View>;
  }
  return <View className="pt-6" style={{ backgroundColor: section.backgroundColor ?? undefined }}>
    {!!(section.title || section.subtitle) && <SectionTitle subtitle={section.subtitle}>{section.title}</SectionTitle>}
    {section.kind === 'text'
      ? <Text className="px-4 pb-4 text-[15px] leading-6 text-ink/70">{section.body}</Text>
      : section.imageUrl && <View className="mx-4 mb-3 overflow-hidden rounded-2xl">
        <AppImage source={{ uri: section.imageUrl }} style={{ width: '100%', aspectRatio: 2.4 }} resizeMode="cover" />
      </View>}
  </View>;
}
