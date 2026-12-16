import { useBannerImageLayout } from '../../../../components/media/useBannerImageLayout';
import { useState } from 'react';
import { View } from 'react-native';
import { AppImage } from '../../../../components/AppImage';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';
import { HOME_TAB_PALETTES } from '../../header-theme/homeHeaderPalette';

// Admin → Quick categories → Sweets → Header banner image.
// Artwork contains its own copy; never overlay placeholder text on it.
export function SweetsWelcomeBanner({ imageUrl }: { imageUrl?: string | null }) {
  useLanguageRender();
  const [failedImage, setFailedImage] = useState<string>();
  const activeImage = imageUrl && imageUrl !== failedImage ? imageUrl : undefined;
  const { aspectRatio, onLoad } = useBannerImageLayout(activeImage ?? 'asset:sweets-placeholder');
  return (
    <View
      testID="sweets-welcome-banner"
      style={{
        width: '100%',
        aspectRatio,
        backgroundColor: HOME_TAB_PALETTES.sweets.bottom,
        overflow: 'hidden',
      }}
    >
      {imageUrl && imageUrl !== failedImage ? (
        <AppImage
          source={{ uri: imageUrl }}
          onError={() => setFailedImage(imageUrl)}
          onLoad={onLoad}
          resizeMode="contain"
          style={{ width: '100%', height: '100%' }}
          accessibilityLabel={translateCopy('Sweets')}
        />
      ) : <AppImage source={require('../../../../../assets/illustrations/diwali-section.webp')} onLoad={onLoad} resizeMode="contain" style={{ width: '100%', height: '100%' }} accessible={false} />}
    </View>
  );
}
