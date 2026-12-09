import { View } from 'react-native';
import { sweetsPalette } from '../sweetsPalette';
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
      style={{ backgroundColor: sweetsPalette.background, paddingBottom: 26 }}
    >
      <SweetsWelcomeBanner imageUrl={imageUrl} />
      <SweetsWelcomeRibbon imageUrl={iconUrl} />
      <SweetsBannerEdge />
    </View>
  );
}
