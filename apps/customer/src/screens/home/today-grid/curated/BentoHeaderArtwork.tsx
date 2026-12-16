import { useState } from 'react';
import { AppImage } from '../../../../components/AppImage';
import { useCopyImage } from '../../../../api/appConfig';

// Share the existing Admin → Today grid header upload, without inventing a
// default heading when no artwork has been published.
export function BentoHeaderArtwork({ width }: { width: number }) {
  const uri = useCopyImage('home.todayGrid.headerImageUrl', '');
  const [loaded, setLoaded] = useState<{ uri: string; ratio: number } | null>(null);
  const [failed, setFailed] = useState('');
  if (!uri || failed === uri) return null;
  const ratio = loaded?.uri === uri ? loaded.ratio : 4;
  return <AppImage source={{ uri }} accessibilityLabel="Home collections" resizeMode="contain"
    style={{ width, height: Math.min(140, Math.round(width / ratio)), marginBottom: 10 }}
    onError={() => setFailed(uri)}
    onLoad={event => {
      const { width: imageWidth, height } = event.source;
      if (imageWidth > 0 && height > 0) setLoaded({ uri, ratio: imageWidth / height });
    }} />;
}
