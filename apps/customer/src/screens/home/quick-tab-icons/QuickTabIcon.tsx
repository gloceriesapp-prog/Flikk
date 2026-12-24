import { useState } from 'react';
import { View } from 'react-native';
import type { IconSvgElement } from '@hugeicons/react-native';
import { AppIcon } from '../../../components/AppIcon';
import { AppImage } from '../../../components/AppImage';
import { colors } from '../../../theme/tokens';
import { QUICK_TAB_ICON_DP, quickTabIconUri } from './policy';

const RESIZING_ENABLED = process.env.EXPO_PUBLIC_QUICK_TAB_CDN_RESIZING === 'true';
const canvas = { width: QUICK_TAB_ICON_DP, height: QUICK_TAB_ICON_DP };

// No per-tab fetches, timers or image processing on the JS thread. expo-image
// retains compressed files on disk and decoded icons in memory across switches.
export function QuickTabIcon({ uri, icon, color = colors.ink }: { uri?: string; icon: IconSvgElement; color?: string }) {
  const [failedUri, setFailedUri] = useState<string>();
  const [failedOriginal, setFailedOriginal] = useState<string>();
  const resized = uri ? quickTabIconUri(uri, RESIZING_ENABLED) : undefined;
  const source = resized && failedUri !== resized ? resized : uri;
  return (
    <View style={canvas} className="items-center justify-end">
      {source && failedOriginal !== uri ? (
        <AppImage
          source={{ uri: source }}
          style={canvas}
          resizeMode="contain"
          contentPosition="bottom center"
          cachePolicy="memory-disk"
          priority="high"
          transition={0}
          accessible={false}
          onError={() => {
            if (source !== uri) setFailedUri(source);
            else setFailedOriginal(uri);
          }}
        />
      ) : (
        <AppIcon icon={icon} size={QUICK_TAB_ICON_DP} color={color} />
      )}
    </View>
  );
}
