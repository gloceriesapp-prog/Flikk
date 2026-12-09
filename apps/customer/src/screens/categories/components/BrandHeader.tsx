import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { View } from 'react-native';
import { AppImage } from '../../../components/AppImage';

interface Props {
  brand: { name: string; imageUrl: string | null; bannerUrl?: string | null };
}

export function BrandHeader({ brand }: Props) {
  useLanguageRender();
  if (brand.bannerUrl) return (
    <View className="mb-5 overflow-hidden rounded-2xl">
      <AppImage accessibilityLabel={translateUI("ui.15a920971d1b9f2a", {value1: brand.name}, "{value1} banner")} source={{ uri: brand.bannerUrl }}
        style={{ width: '100%', aspectRatio: 2.5 }} contentFit="cover" />
    </View>
  );
  if (!brand.imageUrl) return null;
  return (
    <View className="mb-5 items-center rounded-2xl bg-gray-100 py-4">
      <AppImage accessibilityLabel={translateUI("ui.eb0a6852a50f1384", {value1: brand.name}, "{value1} logo")} source={{ uri: brand.imageUrl }}
        style={{ width: 96, height: 96 }} contentFit="contain" />
    </View>
  );
}
