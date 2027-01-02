import { useWindowDimensions, View } from 'react-native';
import type { WaveBanner as Banner } from '../../../../../../packages/home-content/waveBanner.js';
import { AppImage as Image } from '../../../components/AppImage';

// Admin's picture, edge to edge: the phone's width, and the height its own shape
// gives at that width, so it is never cropped or stretched.
export function WaveBanner({ banner }: { banner: Banner }) {
  const { width } = useWindowDimensions();
  const size = { width, height: Math.round((width * banner.height) / banner.width) };
  return <View testID="home-wave-banner" style={size}>
    <Image source={{ uri: banner.imageUrl }} style={size} contentFit="cover" accessible={false} />
  </View>;
}
