import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { Pressable, View } from 'react-native';
import { AppImage as Image } from '../../../../components/AppImage';
import { PLACEHOLDER_IMAGE_URI } from '../../../../theme/placeholderImage';
import type { Product } from '../../products/types';

import { useActionInSectionHeading } from '../../section-heading/SectionHeadingScope';

interface Props {
  products: Product[];
  sectionTitle: string;
  onPress: () => void;
  label?: string;
  avatarCount?: number;
}

export function SeeAllProductsButton({ products, sectionTitle, onPress, label = 'Explore more', avatarCount = 3 }: Props) {
  useLanguageRender();
  const inHeading = useActionInSectionHeading(onPress);
  if (inHeading) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={translateUI("ui.fe49d0d19d138723", {value1: sectionTitle.toLowerCase()}, "Explore more {value1} products")}
      onPress={onPress}
      className="mt-5 min-h-[56px] w-full flex-row items-center justify-center gap-3 rounded-2xl border border-[#E6E8EC] bg-[#F5F6F8] px-4 py-2 active:bg-[#ECEEF2]"
    >
      {avatarCount > 0 && (
        <View className="flex-row items-center" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {products.slice(0, avatarCount).map((product, index) => (
            <View key={product.id} className="h-[34px] w-[34px] overflow-hidden rounded-full border-2 border-white bg-white" style={{ marginLeft: index === 0 ? 0 : -11, zIndex: index + 1 }}>
              <Image source={{ uri: product.imageUrl || PLACEHOLDER_IMAGE_URI }} className="h-full w-full" resizeMode="contain" />
            </View>
          ))}
        </View>
      )}
      <View className="flex-shrink flex-row items-center gap-2">
        <Text className="flex-shrink text-[16px] font-semibold text-[#4352A1]">{label}</Text>
        <View style={{ width: 0, height: 0, borderTopWidth: 5, borderBottomWidth: 5, borderLeftWidth: 6, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: '#4352A1' }} />
      </View>
    </Pressable>
  );
}
