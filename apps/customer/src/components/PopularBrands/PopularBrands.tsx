import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
import { ScreenSkeleton } from '../loading/ScreenSkeleton';
import { useQuery } from '@tanstack/react-query';
import { useIsFocused } from '@react-navigation/native';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { fetchPopularBrands, type PopularBrand } from '../../api/brands';
import { BrandTile } from './BrandTile';

interface Props {
  onSelect: (brand: PopularBrand) => void;
  onSeeAll: () => void;
  previewLimit?: 5 | 10;
  titleSpacing?: number;
  alwaysShowSeeAll?: boolean;
  // Kept for callers; every tile now uses the same white face.
  cardBackground?: 'gray' | 'white';
}

export function PopularBrands({ onSelect, onSeeAll, previewLimit = 10, titleSpacing = 8, alwaysShowSeeAll = false }: Props) {
  useLanguageRender();
  const isFocused = useIsFocused();
  const query = useQuery({
    queryKey: ['popular-brands', 'preview'],
    queryFn: ({ signal }) => fetchPopularBrands(signal),
    enabled: isFocused,
    // Re-entering the screen refreshes saved admin selections; cached tiles stay visible.
    staleTime: 0,
    refetchInterval: isFocused ? 60_000 : false,
    retry: 1,
  });
  const brands = query.data ?? [];
  const visibleBrands = brands.slice(0, previewLimit);
  // About four tiles across with a peek of the fifth, so the row reads as scrollable.
  const { width } = useWindowDimensions();
  const tileSize = Math.round((width - 32 - GAP * 3) / 4.25);

  if (!brands.length && !query.isPending && !query.isError) return null;

  return (
    <View className="pt-3">
      <View className="flex-row items-center justify-between px-5" style={{ marginBottom: titleSpacing }}>
        <Text accessibilityRole="header" className="text-[17px] font-bold text-ink/90">{translateUI("ui.097b6a51e3476f7c", undefined, "Popular Brands")}</Text>
        {(alwaysShowSeeAll || brands.length > previewLimit) && <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.2c756cb548b0cdb3", undefined, "See all brands")}
          onPress={onSeeAll} className="min-h-11 justify-center pl-4">
          <Text className="text-sm font-semibold text-ink/70">{translateUI("ui.d7a8c446069a0585", undefined, "See all")}</Text>
        </Pressable>}
      </View>
      {query.isPending && brands.length === 0 && <ScreenSkeleton layout="categories" rows={1} label={translateUI("ui.9f7b1e6146585418", undefined, "Loading popular brands")} />}
      {query.isError && <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.8615ebf20fd139cd", undefined, "Retry popular brands")}
        onPress={() => void query.refetch()} className="mx-5 mb-3 min-h-11 justify-center rounded-xl bg-gray-100 px-3 py-2">
        <Text className="text-sm text-ink/70">{translateUI("ui.99b6e9cd90a69f41", undefined, "Couldn’t refresh brands. Tap to retry.")}</Text>
      </Pressable>}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: GAP, paddingBottom: 4 }}>
        {visibleBrands.map(brand => <BrandTile key={brand.id} brand={brand} size={tileSize} onPress={() => onSelect(brand)} />)}
      </ScrollView>
    </View>
  );
}

const GAP = 12;
