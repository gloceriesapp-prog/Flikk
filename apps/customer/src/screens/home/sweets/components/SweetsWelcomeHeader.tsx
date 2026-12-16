import { View } from 'react-native';
import { HOME_TAB_PALETTES } from '../../header-theme/homeHeaderPalette';
import { SweetsWelcomeBanner } from './SweetsWelcomeBanner';
import { SweetsWelcomeRibbon } from './SweetsWelcomeRibbon';
import { SweetsBannerEdge } from './SweetsBannerEdge';

export function SweetsWelcomeHeader({
  imageUrl,
  iconUrl,
}: {
  imageUrl?: string | null;
  iconUrl?: string;
}) {
  return (
    <View
      testID="sweets-welcome-header"
      style={{ backgroundColor: HOME_TAB_PALETTES.sweets.bottom, paddingBottom: 26 }}
    >
      <SweetsWelcomeBanner imageUrl={imageUrl} />
      <SweetsWelcomeRibbon imageUrl={iconUrl} />
      <SweetsBannerEdge />
    </View>
  );
}
