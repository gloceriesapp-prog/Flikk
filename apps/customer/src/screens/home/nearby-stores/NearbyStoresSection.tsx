import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ScrollView, useWindowDimensions, View } from 'react-native';

import { useNearbyStores } from './useNearbyStores';
import { StoreTileCard } from '../components/StoreTileCard';
import { HomeSectionButton } from '../components/HomeSectionButton';

import type { AppStackParamList } from '../../../navigation/types';

const ROW_STORE_COUNT = 4;
const STORE_CARD_ASPECT_RATIO = 16 / 10;

export function NearbyStoresSection() {
  useLanguageRender();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width - 40, 240);
  const navigation =
    useNavigation<
      NativeStackNavigationProp<AppStackParamList>
    >();

  const { data: stores = [] } = useNearbyStores();

  const rowStores = stores.slice(
    0,
    ROW_STORE_COUNT,
  );

  function goToStore(
    storeId: string,
    storeName: string,
  ) {
    navigation.navigate('StoreDetail', {
      storeId,
      storeName,
    });
  }

  if (rowStores.length === 0) {
    return null;
  }

  return (
    <View className="pt-8">
      {/* SECTION HEADER */}
      <View
        className="
          mb-4
          flex-row
          items-end
          justify-between
          px-5
        "
      >
        <View className="flex-1">
          <Text
            className="
              text-[19px]
              font-bold
              tracking-[-0.4px]
              text-ink/90
            "
          >
            {translateUI("ui.94415c2254271385", undefined, "Stores near you")}</Text>
        </View>

        <View
          className="
            rounded-full
            bg-[#155DFC]/[0.08]
            px-3
            py-1.5
          "
        >
          <Text
            className="
              text-[11px]
              font-semibold
              text-[#155DFC]
            "
          >
            {translateUI("ui.a994cd47d47c8a03", undefined, "Nearby")}</Text>
        </View>
      </View>

      {/* STORE RAIL */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="
          gap-3
          px-5
          pb-1
        "
      >
        {rowStores.map((store) => (
          <StoreTileCard
            key={store.id}
            width={cardWidth}
            aspectRatio={STORE_CARD_ASPECT_RATIO}
            store={{
              ...store,
              metaLabel:
                store.distanceLabel
                  ? `${store.distanceLabel} away`
                  : undefined,
            }}
            onPress={() =>
              goToStore(
                store.id,
                store.name,
              )
            }
          />
        ))}

      </ScrollView>
      <HomeSectionButton
        label={translateUI("ui.86964b90f0591339", undefined, "See all nearby stores")}
        items={rowStores.slice(0, 3).map((store) => ({ id: store.id, imageUrl: store.photoUrl }))}
        onPress={() => navigation.navigate('Store')}
      />
    </View>
  );
}
