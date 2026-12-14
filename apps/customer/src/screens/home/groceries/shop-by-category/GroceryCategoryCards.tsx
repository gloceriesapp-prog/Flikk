import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../../features/language/translate';
import { Pressable, ScrollView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppImage } from '../../../../components/AppImage';
import type { HomeContentItem } from '../../content/contracts';

interface Props {
  items: HomeContentItem[];
  imageForItem: (item: HomeContentItem) => string | undefined;
  onOpen: (item: HomeContentItem) => void;
}

// Card colours repeat in this order; the ring sits outside a thin white gap.
export const CARD_THEMES = [
  { ring: '#D5D8DE', fill: ['#E5483B', '#D7362C'], text: '#FFFFFF' },
  { ring: '#EE8A3C', fill: ['#E2403C', '#8F1717'], text: '#FFFFFF' },
  { ring: '#EE8A3C', fill: ['#FAD660', '#F2B437'], text: '#101010' },
  { ring: '#7FB3E8', fill: ['#4F8FE0', '#2559B5'], text: '#FFFFFF' },
] as const;

// ponytail: picsum stand-in until each category item gets its own artwork in admin.
const sampleImage = (item: HomeContentItem) => `https://picsum.photos/seed/${encodeURIComponent(item.id)}/300/300`;

// Grocery categories as a horizontal row of promo cards: title on top,
// artwork below. Admin's category items decide how many cards show.
export function GroceryCategoryCards({ items, imageForItem, onOpen }: Props) {
  useLanguageRender();
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20, gap: 10 }}>
    {items.map((item, index) => {
      const theme = CARD_THEMES[index % CARD_THEMES.length]!;
      return <Pressable key={item.id} testID="grocery-category-card" accessibilityRole="button"
        accessibilityLabel={translateUI('ui.534dd7d583096a14', { value1: item.title }, 'Shop {value1}')}
        onPress={() => onOpen(item)} className="active:opacity-80"
        style={{ width: 124, height: 158, borderRadius: 26, borderWidth: 3, borderColor: theme.ring, padding: 4, backgroundColor: '#FFFFFF' }}>
        <LinearGradient colors={theme.fill} style={{ flex: 1, borderRadius: 19, overflow: 'hidden', alignItems: 'center', paddingTop: 12 }}>
          <Text numberOfLines={2} className="px-2 text-center text-[15px] font-bold leading-[18px] tracking-[-0.2px]" style={{ color: theme.text }}>
            {item.title}
          </Text>
          <AppImage source={{ uri: imageForItem(item) || sampleImage(item) }} resizeMode="contain" accessible={false}
            style={{ flex: 1, width: '86%', marginTop: 6, marginBottom: 6 }} />
        </LinearGradient>
      </Pressable>;
    })}
  </ScrollView>;
}
