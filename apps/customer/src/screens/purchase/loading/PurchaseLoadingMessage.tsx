import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { View } from 'react-native';
import { ScreenSkeleton } from '../../../components/loading/ScreenSkeleton';

export function PurchaseLoadingMessage() {
  useLanguageRender();
  return <View style={{ paddingHorizontal: 20 }}><ScreenSkeleton layout="list" rows={3} label={translateUI("ui.3eaa6b36b0b665a7", undefined, "Loading orders")} /></View>;
}
