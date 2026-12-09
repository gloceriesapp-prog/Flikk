import { SectionTitle } from '../components/SectionTitle';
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

export function NearbyStoresSection({ title = 'Stores near you', subtitle }: { title?: string; subtitle?: string | null }) {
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
    <View className="mb-10 pt-10">
      <SectionTitle subtitle={subtitle}>{title}</SectionTitle>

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
        hasMore={stores.length > rowStores.length}
        label={translateUI("ui.86964b90f0591339", undefined, "See all nearby stores")}
        items={rowStores.slice(0, 3).map((store) => ({ id: store.id, imageUrl: store.photoUrl }))}
        onPress={() => navigation.navigate('Store')}
      />
    </View>
  );
}
