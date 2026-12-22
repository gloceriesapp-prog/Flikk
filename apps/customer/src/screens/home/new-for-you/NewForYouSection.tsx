import { useCopyText } from '../../../api/appConfig';
import { HomeProductCollectionButton } from '../components/HomeSectionButton';
import { useEverydayEssentials } from '../everyday-essentials/useEverydayEssentials';
import { ProductSection } from '../products/ProductSection';
import { SectionSkeleton } from '../loading/SectionSkeleton';
import { homePreviewLimit, type HomeProductLayout } from '../../../../../../packages/home-content/sectionLayout.js';

// The shared catalogue is ordered by products.created_at DESC on the server.
// Keep that order in both the preview and collection; no pins, shuffle or
// discount-based ranking should move an older item ahead of a recent one.
export function NewForYouSection({ title, subtitle, layout = 'horizontal' }: {
  title: string; subtitle: string | null; layout?: HomeProductLayout;
}) {
  const { data: products = [], isPending } = useEverydayEssentials();
  const t = useCopyText();
  if (!products.length) return isPending ? <SectionSkeleton /> : null;
  const heading = title || 'New for you';
  const preview = products.slice(0, homePreviewLimit(layout));
  return <>
    <ProductSection title={heading} subtitle={subtitle} products={preview} layout={layout} />
    <HomeProductCollectionButton label={t('home.newForYou.buttonText', 'Explore products')}
      title={heading} products={products} preview={preview} />
  </>;
}
