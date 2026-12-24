import { headerBannerBackground } from '../../header-theme/homeHeaderPalette';
import { useBannerImageLayout } from '../../../../components/media/useBannerImageLayout';
import { useState } from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { AppImage } from '../../../../components/AppImage';

export const UDUPI_WELCOME_IMAGE = 'https://images.gloceries.com/banners/ca0cdb9c-4682-4fd8-90c2-c93ab7f8e2ac.webp';
const BASE_COLOR = headerBannerBackground({ name: 'Udupi', contentKey: 'regional' });
const IMAGE_RATIO = 1672 / 941;
const EDGE_WIDTH = 400;
const EDGE_HEIGHT = 14;

// A single compound SVG path gives a fine, irregular pixel edge without
// hundreds of native views. Deterministic positions never shimmer on render.
const dottedEdge = `M0 0H400V3 ${Array.from({ length: 200 }, (_, i) => {
  const x = 400 - (i + 1) * 2;
  const y = 2 + ((i * 17 + 3) % 5);
  return `H${x + 2}V${y}H${x}`;
}).join(' ')}V0Z ` + Array.from({ length: 100 }, (_, i) => {
  const x = i * 4 + ((i * 7) % 3);
  const y = 7 + ((i * 11) % 5);
  return i % 3 === 0 ? '' : `M${x} ${y}h1.5v1.5h-1.5Z`;
}).join(' ');

export function UdupiWelcomeBanner({ imageUrl }: { imageUrl?: string }) {
  const uri = imageUrl?.trim() || UDUPI_WELCOME_IMAGE;
  // A replacement upload gets its own error state, so an earlier failed image
  // cannot leave the newly published header stuck on fallback artwork.
  return <UdupiWelcomeArtwork key={uri} uri={uri} />;
}

function UdupiWelcomeArtwork({ uri }: { uri: string }) {
  const [failed, setFailed] = useState(false);
  const { aspectRatio, onLoad } = useBannerImageLayout(failed ? 'asset:udupi-placeholder' : uri, IMAGE_RATIO);
  return (
    <View testID="udupi-welcome-banner" className="w-full bg-white">
      <View style={{ backgroundColor: BASE_COLOR }}>
        <View style={{ width: '100%', aspectRatio, overflow: 'hidden' }}>
          <AppImage
            source={failed ? require('../../../../../assets/illustrations/Village-section.webp') : { uri }}
            onError={() => setFailed(true)}
            onLoad={onLoad}
            style={{ width: '100%', height: '100%' }}
            resizeMode="contain"
            priority="high"
            transition={0}
            accessible={false}
          />
          <LinearGradient pointerEvents="none" colors={[`${BASE_COLOR}00`, BASE_COLOR]}
            style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 24 }} />
        </View>
        <View style={{ height: 10 }} />
      </View>
      <Svg pointerEvents="none" accessible={false} width="100%" height={EDGE_HEIGHT}
        viewBox={`0 0 ${EDGE_WIDTH} ${EDGE_HEIGHT}`} preserveAspectRatio="none">
        <Path d={dottedEdge} fill={BASE_COLOR} />
      </Svg>
    </View>
  );
}
