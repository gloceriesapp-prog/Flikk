import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { ScreenSkeleton } from '../../../components/loading/ScreenSkeleton';
import { Pressable, View } from 'react-native';
import type { TrackingState } from '../state/trackingState';
export function TrackingFeedback({ state, retry, busy, updatedAt = 0 }: {
    state: TrackingState;
    retry: () => void;
    busy: boolean;
    updatedAt?: number;
}) {
  useLanguageRender();
    if (state === 'loading')
        return <View className="flex-1 px-5"><ScreenSkeleton layout="tracking" label={translateUI("ui.8b6f2c6f32af764d", undefined, "Loading order tracking")} /></View>;
    const stale = state === 'stale';
    const unavailable = state === 'unavailable';
    return <View className={stale ? 'mx-5 mt-3 rounded-2xl bg-white p-4' : 'flex-1 items-center justify-center px-8'} accessibilityLiveRegion="polite">
        <Text className="text-[16px] font-semibold text-black">{stale ? translateUI("ui.aa64f392cadadb8d", undefined, "Updates temporarily unavailable") : unavailable ? translateUI("ui.85513642bea208d8", undefined, "Order unavailable") : state === 'connection-error' ? translateUI("ui.e40966162b117e6e", undefined, "Unable to connect") : translateUI("ui.f3d091220e786e99", undefined, "Could not load tracking")}</Text>
        <Text className="mt-2 text-[13px] font-medium text-gray-600">{stale ? translateUI("ui.fdd717bac0245189", {value1: updatedAt ? ` at ${new Date(updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}, "Showing your last update{value1}.") : unavailable ? translateUI("ui.0259d407a4749290", undefined, "This order could not be found or is no longer accessible.") : translateUI("ui.481859b689b0d0d9", undefined, "Check your connection and try again.")}</Text>
        <Pressable accessibilityRole="button" disabled={busy} onPress={retry} className="mt-3 rounded-xl bg-primary px-5 py-2.5"><Text className="font-semibold text-white">{busy ? translateUI("ui.a16c8b1c95956fba", undefined, "Retrying…") : translateUI("ui.942087cc2d41e013", undefined, "Retry")}</Text></Pressable>
    </View>;
}
