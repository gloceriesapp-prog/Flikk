import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { ScreenSkeleton } from '../../../components/loading/ScreenSkeleton';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';

export function MapLoadingState({ onRetry }: { onRetry: () => void }) {
  useLanguageRender();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 10000);
    return () => clearTimeout(timer);
  }, []);
  return <View testID="map-loading-cover" style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center', paddingBottom: 180, ...(Platform.OS === 'android' ? { backgroundColor: '#F4F5F7' } : {}) }]}>
    <View className="w-[280px] items-center gap-3 rounded-2xl bg-[#F4F5F7] px-5 py-4">
      {!slow && (Platform.OS === 'android' ? <View accessible accessibilityRole="progressbar" accessibilityLabel={translateUI("ui.7c0de7c6de078a43", undefined, "Loading map")} accessibilityState={{busy:true}} style={{alignItems:'center',gap:12}}>
        <ActivityIndicator size="large" color="#202027" />
        <Text className="text-[14px] font-semibold text-[#373737]">{translateUI("ui.7c0de7c6de078a43", undefined, "Loading map")}</Text>
      </View> : <ScreenSkeleton layout="map" label={translateUI("ui.7c0de7c6de078a43", undefined, "Loading map")} />)}
      {slow && <Text accessibilityLiveRegion="polite" className="text-center text-[14px] font-medium text-[#373737]">{translateUI("ui.56809e32c8feb103", undefined, "The map is taking longer to load")}</Text>}
      {slow && <>
        <Text className="text-center text-[12px] leading-[18px] text-[#737373]">{translateUI("ui.176afd02072f8b0f", undefined, "Check your internet connection and try again.")}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.d7c660b8418cb7ad", undefined, "Retry loading map")} onPress={onRetry}
          className="min-h-11 justify-center rounded-xl bg-white px-5 py-2.5">
          <Text className="text-[14px] font-semibold text-[#155DFC]">{translateUI("ui.e2c015106db1b139", undefined, "Retry map")}</Text>
        </Pressable>
      </>}
    </View>
  </View>;
}
