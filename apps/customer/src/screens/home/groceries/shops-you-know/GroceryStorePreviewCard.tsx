import { CatalogueName } from '../../../../features/language/content/useCatalogueName';
import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { Pressable, View } from 'react-native';
import { ArrowRight01Icon, Store03Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../../components/AppIcon';
import { PopularProductRow } from '../../../store-list/popular/PopularProductRow';
import type { NearbyStore } from '../../nearby-stores/useNearbyStores';
import type { Product } from '../../products/types';

const ACCENT = '#155DFC';

interface Props {
  store: NearbyStore & { products: Product[] };
  onOpen: () => void;
  showButton?: boolean;
  buttonLabel?: string;
}

export function GroceryStorePreviewCard({ store, onOpen, showButton = false, buttonLabel = 'View store' }: Props) {
  useLanguageRender();
  return (
    <View className="w-[308px] overflow-hidden rounded-[28px] bg-white border border-gray-200 shadow-sm shadow-black/[0.05]">
      <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.e4f6404e6b021aa9", {value1: store.name}, "Visit {value1}")} onPress={onOpen} className="px-4 pb-4 pt-4 active:bg-[#FAFAFA]">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-1.5 rounded-full bg-[#155DFC]/[0.08] px-2.5 py-1.5">
            <AppIcon icon={Store03Icon} size={13} color={ACCENT} strokeWidth={2} />
            <Text className="text-[12px] font-semibold text-[#155DFC]">{translateUI("ui.a994cd47d47c8a03", undefined, "Nearby")}</Text>
          </View>
          <View className="h-9 w-9 items-center justify-center rounded-full bg-[#F7F7F7]">
            <AppIcon icon={ArrowRight01Icon} size={16} color="#111111" strokeWidth={2} />
          </View>
        </View>
        <Text numberOfLines={1} className="mt-3.5 text-[17px] font-semibold tracking-[-0.35px] text-[#111111]"><CatalogueName entity="store" id={store.id} name={store.name} /></Text>
        <View className="mt-2 flex-row flex-wrap gap-x-2 gap-y-1">
          <Text className={`text-[11px] font-semibold ${store.isOpen ? 'text-[#407039]' : 'text-ink/50'}`}>
            {store.isOpen ? translateUI("ui.14b67e6207b2b806", undefined, "Open now") : translateUI("ui.b7c1a931fe0ddaf7", undefined, "Closed now")}
          </Text>
          {store.distanceLabel && <Text className="text-[11px] text-ink/50">{store.distanceLabel} {translateUI("ui.f85e0923cc2d3af5", undefined, " away")}</Text>}
        </View>
      </Pressable>
      <View className="px-2.5 pb-2.5">
        <View className="overflow-hidden rounded-2xl bg-[#F7F7F7]">
          {store.products.map((product, index) => (
            <View key={product.id} className={index === store.products.length - 1 ? '' : 'border-b border-black/[0.05]'}>
              <PopularProductRow product={product} />
            </View>
          ))}
        </View>
      </View>
      {showButton && <Pressable accessibilityRole="button" onPress={onOpen} className="mx-3 mb-3 min-h-11 items-center justify-center rounded-2xl bg-[#F3F4F6] px-4 py-2.5"><Text className="text-[14px] font-semibold text-[#374151]">{buttonLabel}</Text></Pressable>}
    </View>
  );
}
