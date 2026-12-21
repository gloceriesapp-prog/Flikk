import { useState } from 'react';
import { View } from 'react-native';
import { AppImage } from '../../../../../components/AppImage';
import { SendServiceIcon, type SendServiceIconName } from './SendServiceIcon';

export function SendArtwork({ file, fallback, size }: { file: string; fallback: SendServiceIconName; size: number }) {
  const [failed, setFailed] = useState(false);
  return <View accessible={false} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    {failed ? <SendServiceIcon service={fallback} /> : <AppImage source={{ uri: `https://images.gloceries.com/icons/${file}.png` }}
      style={{ width: size, height: size }} contentFit="contain" transition={120} onError={() => setFailed(true)} />}
  </View>;
}
