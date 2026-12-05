import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { View } from 'react-native';
import { ScreenSkeleton } from '../../../components/loading/ScreenSkeleton';

export function HomeLoader() {
  useLanguageRender();
  return <View className="flex-1 bg-white px-5 pt-4" testID="home-loading-skeleton">
    <ScreenSkeleton layout="list" rows={1} label={translateUI("ui.21fd214e70578ccd", undefined, "Loading delivery area")} />
    <ScreenSkeleton layout="categories" rows={1} />
    <ScreenSkeleton label={translateUI("ui.a1b0c7e8da04c3e4", undefined, "Loading home products")} />
  </View>;
}
