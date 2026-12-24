import { useBannerImageLayout } from '../../../../components/media/useBannerImageLayout';
import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { AppImage } from '../../../../components/AppImage';
import { FESTIVAL_BANNER_ASPECT_RATIO } from '../data';

// Full-width welcome artwork directly beneath the festival header. It uses
// Home's image sizing rule, retains measured geometry and never crops a logo.
export function FestivalBanner({ uri, label, backgroundColor }: { uri: string | null; label: string; backgroundColor: string }) {
  useLanguageRender();
  const { aspectRatio, onLoad } = useBannerImageLayout(uri ?? 'festival-empty', FESTIVAL_BANNER_ASPECT_RATIO);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    if (!uri || failed !== uri) return;
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') setFailed(null); });
    return () => subscription.remove();
  }, [uri, failed]);
  if (!uri) return null;
  if (failed === uri) return <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.57c1c95ae3f21e51", {value1: label}, "Retry {value1} welcome image")} onPress={() => setFailed(null)} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor }}><Text style={{ color: '#475467', fontSize: 12 }}>{translateUI("ui.9206f33522728bde", undefined, "Reload welcome image")}</Text></Pressable>;
  return <View testID="festival-welcome-banner" style={{ width: '100%', aspectRatio, overflow: 'hidden', backgroundColor }}>
    <AppImage source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="contain" priority="high" transition={0}
      accessibilityLabel={translateUI("ui.1c400cea71c895bc", {value1: label}, "{value1} welcome banner")} onError={() => setFailed(uri)} onLoad={onLoad} />
  </View>;
}
