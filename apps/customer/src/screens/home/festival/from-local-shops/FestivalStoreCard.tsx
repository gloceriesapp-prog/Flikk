import { CatalogueName } from '../../../../features/language/content/useCatalogueName';
import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { Pressable, View } from 'react-native';
import { ArrowRight01Icon, Store01Icon } from '@hugeicons/core-free-icons';
import { AppImage } from '../../../../components/AppImage';
import { AppIcon } from '../../../../components/AppIcon';
import type { NearbyStore } from '../../nearby-stores/useNearbyStores';

export function FestivalStoreCard({ store, onPress }: { store: NearbyStore; onPress: () => void }) {
  useLanguageRender();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.8f89c8125ec50386", {value1: store.name, value2: store.isOpen ? 'open' : 'closed'}, "Visit {value1}, {value2}")} onPress={onPress} className="w-[224px] overflow-hidden rounded-3xl border border-ink/10 bg-white active:opacity-80">
      <View className="h-32 items-center justify-center bg-[#F5EFE5]">
        {store.photoUrl ? (
          <AppImage source={{ uri: store.photoUrl }} className="h-full w-full" resizeMode="cover" accessibilityLabel={translateUI("ui.0312a889107bb652", {value1: store.name}, "{value1} storefront")} />
        ) : (
          <AppIcon icon={Store01Icon} size={42} color="#958371" strokeWidth={1.5} />
        )}
        <View className="absolute left-3 top-3 rounded-full bg-white px-2.5 py-1.5">
          <Text className={`text-[11px] font-semibold ${store.isOpen ? 'text-[#237A4B]' : 'text-ink/60'}`}>{store.isOpen ? translateUI("ui.14b67e6207b2b806", undefined, "Open now") : translateUI("ui.c21ead0614e7e1b7", undefined, "Closed")}</Text>
        </View>
      </View>
      <View className="p-4">
        <Text numberOfLines={1} className="text-[15px] font-bold text-ink"><CatalogueName entity="store" id={store.id} name={store.name} /></Text>
        <Text numberOfLines={1} className="mt-1 text-[12px] text-ink/60">{store.locality || store.distanceLabel || 'Nearby shop'}</Text>
        {!store.isOpen && store.openTime && <Text numberOfLines={1} className="mt-1 text-[11px] text-ink/55">{translateUI("ui.3c4fd6be3a05205e", undefined, "Opens ")}{store.openTime}</Text>}
        <View className="mt-4 flex-row items-center justify-between rounded-xl bg-[#F3F4F6] px-3 py-2.5">
          <Text className="text-[12px] font-semibold text-ink/80">{translateUI("ui.2765459db7a221cd", undefined, "Visit shop")}</Text>
          <AppIcon icon={ArrowRight01Icon} size={16} color="#48564A" />
        </View>
      </View>
    </Pressable>
  );
}
