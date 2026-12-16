import { ProductTitleLayout } from '../../products/ProductTitleLayout';
import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { Pressable, View } from 'react-native';
import { ArrowRight01Icon, Store03Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../../components/AppIcon';
import { GroceryProductTile } from '../../groceries/components/GroceryProductTile';
import type { Product } from '../../products/types';

interface Props {
  name: string;
  products: Product[];
  isOpen?: boolean;
  distanceLabel?: string;
  previewOnly?: boolean;
  onOpen?: () => void;
  buttonLabel?: string;
  showButton?: boolean;
}

export function RegionalShopCard({ name, products, isOpen, distanceLabel, previewOnly = false, onOpen, buttonLabel = 'View store', showButton = true }: Props) {
  useLanguageRender();
  return (
    <ProductTitleLayout products={products.slice(0, 3)}><View className="w-[308px] overflow-hidden rounded-[28px] border border-gray-200 bg-white p-4">
      <View className="flex-row items-center gap-1.5 self-start rounded-full bg-[#155DFC]/[0.08] px-2.5 py-1.5">
        <AppIcon icon={Store03Icon} size={13} color="#155DFC" strokeWidth={2} />
        <Text className="text-[12px] font-semibold text-[#155DFC]">{translateUI("ui.a994cd47d47c8a03", undefined, "Nearby")}</Text>
      </View>
      <Text numberOfLines={1} className="mt-3 text-[17px] font-semibold tracking-[-0.35px] text-ink">{name}</Text>
      {!previewOnly && (
        <View className="mt-1.5 flex-row items-center gap-2">
          <Text className={`text-[11px] font-semibold ${isOpen ? 'text-[#407039]' : 'text-ink/50'}`}>{isOpen ? translateUI("ui.14b67e6207b2b806", undefined, "Open now") : translateUI("ui.b7c1a931fe0ddaf7", undefined, "Closed now")}</Text>
          {distanceLabel && <Text className="text-[11px] text-ink/50">{distanceLabel} {translateUI("ui.f85e0923cc2d3af5", undefined, " away")}</Text>}
        </View>
      )}
      <View className="mt-4 flex-row items-start gap-2">
        {products.slice(0, 3).map((product) => (
          <View key={product.id} className="min-w-0 flex-1">
            <GroceryProductTile product={product} previewOnly={previewOnly} />
          </View>
        ))}
      </View>
      {showButton && <Pressable
        disabled={!onOpen}
        accessibilityRole="button"
        accessibilityLabel={onOpen ? translateUI("ui.2efb654c3f5f9ac7", {value1: name}, "View {value1}") : translateUI("ui.65e73454f6bd035f", undefined, "View store unavailable for sample shop")}
        accessibilityState={{ disabled: !onOpen }}
        onPress={onOpen}
        className="mt-5 min-h-11 flex-row items-center justify-center gap-2 rounded-2xl border border-[#E5E7EB] bg-[#F3F4F6] px-4 py-2.5 active:bg-[#E9EBEF]"
      >
        <Text className={`text-[14px] font-semibold ${onOpen ? 'text-[#374151]' : 'text-[#6B7280]'}`}>{buttonLabel}</Text>
        <AppIcon icon={ArrowRight01Icon} size={18} color={onOpen ? '#374151' : '#6B7280'} strokeWidth={2} />
      </Pressable>}
    </View></ProductTitleLayout>
  );
}
