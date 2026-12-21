import { MeatHeaderEdge } from '../header-theme/MeatHeaderEdge';
import { headerBannerBackground } from '../header-theme/homeHeaderPalette';
import { useBannerImageLayout } from '../../../components/media/useBannerImageLayout';
import { useState } from 'react';
import { View } from 'react-native';
import { AppImage } from '../../../components/AppImage';
import { quickCategoryBannerPlaceholder } from '../../../../../../packages/home-content/quickCategoryBanners.js';
import type { RemoteHomeTab } from '../data/useHomeTabs';

const placeholders = {
  fresh: require('../../../../assets/illustrations/Village-section.webp'),
  meat: require('../../../../assets/illustrations/meat-section-banner.webp'),
  festival: require('../../../../assets/illustrations/diwali-section.webp'),
};
export function QuickCategoryHeaderBanner({ tab }: { tab: RemoteHomeTab }) {
  const [failed, setFailed] = useState<string>();
  const uri = tab.headerImageUrl;
  const kind = quickCategoryBannerPlaceholder(tab);
  const meat = kind === 'meat';
  const placeholder = placeholders[kind];
  const source = uri && uri !== failed ? { uri } : placeholder;
  const { aspectRatio, onLoad } = useBannerImageLayout(uri && uri !== failed ? uri : `asset:${placeholder}`);
  const banner = <View testID="quick-category-header-banner" style={{ width: '100%', aspectRatio, backgroundColor: headerBannerBackground(tab), overflow: 'hidden', marginBottom: meat ? 0 : 12 }}>
    <AppImage source={source}
      style={{ width: '100%', height: '100%' }} resizeMode="contain" priority="high" transition={0}
      onLoad={onLoad} accessibilityLabel={`${tab.label ?? tab.name} banner`} onError={() => { if (uri) setFailed(uri); }} />
  </View>;
  return meat ? <View style={{ marginBottom: 12 }}>{banner}<MeatHeaderEdge /></View> : banner;
}
