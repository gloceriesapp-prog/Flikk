import { View } from 'react-native';
import { AppImage } from '../../../../components/AppImage';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';
import { sweetsPalette } from '../sweetsPalette';

// Admin → Quick categories → Sweets → Header banner image.
// Artwork contains its own copy; never overlay placeholder text on it.
export function SweetsWelcomeBanner({ imageUrl }: { imageUrl?: string | null }) {
  useLanguageRender();
  return (
    <View
      testID="sweets-welcome-banner"
      style={{
        width: '100%',
        aspectRatio: 2.7,
        backgroundColor: sweetsPalette.background,
        overflow: 'hidden',
      }}
    >
      {imageUrl ? (
        <AppImage
          source={{ uri: imageUrl }}
          resizeMode="cover"
          style={{ width: '100%', height: '100%' }}
          accessibilityLabel={translateCopy('Sweets')}
        />
      ) : null}
    </View>
  );
}
