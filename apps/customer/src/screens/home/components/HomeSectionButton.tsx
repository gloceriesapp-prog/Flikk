import { hasMoreItems } from './hasMoreItems';
import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ArrowRight02Icon } from '@hugeicons/core-free-icons';
import { Pressable, View } from 'react-native';
import { AppIcon } from '../../../components/AppIcon';
import { AppImage } from '../../../components/AppImage';
import type { AppStackParamList } from '../../../navigation/types';
import { PLACEHOLDER_IMAGE_URI } from '../../../theme/placeholderImage';
import type { Product } from '../products/types';

import { useActionInSectionHeading } from '../section-heading/SectionHeadingScope';

interface Props {
  label: string;
  items?: { id: string; imageUrl?: string }[];
  onPress: () => void;
  plain?: boolean;
  hasMore?: boolean;
  accessibilityLabel?: string;
}

export function HomeSectionButton({ label, items = [], onPress, plain = false, hasMore = true, accessibilityLabel = label }: Props) {
  useLanguageRender();
  const inHeading = useActionInSectionHeading(hasMore ? onPress : undefined);
  if (!hasMore || inHeading) return null;
  return (
    <View className={plain ? "px-3 pt-3" : "px-4 pb-3 pt-5"}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        className="min-h-[56px] flex-row items-center justify-center rounded-2xl border border-[#E6E8EC] bg-[#F5F6F8] px-4 py-2 active:bg-[#ECEEF2]"
      >
        {!plain && items.length > 0 && (
          <View className="mr-3 flex-row items-center" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {items.slice(0, 3).map((item, index) => (
              <View
                key={item.id}
                className="h-[34px] w-[34px] overflow-hidden rounded-full border-2 border-white bg-white"
                style={{ marginLeft: index === 0 ? 0 : -11, zIndex: index + 1 }}
              >
                <AppImage
                  source={{ uri: item.imageUrl || PLACEHOLDER_IMAGE_URI }}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="contain"
                />
              </View>
            ))}
          </View>
        )}
        <Text numberOfLines={1} className={plain ? "shrink text-[16px] font-bold text-ink" : "shrink text-[16px] font-semibold text-[#4352A1]"}>{label}</Text>
        {plain ? (
          <View className="ml-1">
            <AppIcon icon={ArrowRight02Icon} size={15} color="#111827" strokeWidth={2.4} />
          </View>
        ) : (
          <View style={{ marginLeft: 8, width: 0, height: 0, borderTopWidth: 5, borderBottomWidth: 5, borderLeftWidth: 6, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: '#4352A1' }} />
        )}
      </Pressable>
    </View>
  );
}

export function HomeProductCollectionButton({
  label, title, products, preview = products, showDiscountBadge, plain,
}: {
  label: string;
  title: string;
  products: Product[];
  preview?: Product[];
  showDiscountBadge?: boolean;
  plain?: boolean;
}) {
  useLanguageRender();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  if (!hasMoreItems(preview, products)) return null;

  function openCollection() {
    // Keep the same products the customer saw first, then add the rest of the feed.
    const unique = new Map<string, Product>();
    for (const product of [...preview, ...products]) {
      if (!unique.has(product.id)) unique.set(product.id, product);
    }
    navigation.navigate('HomeSectionCollection', {
      title, products: [...unique.values()], showDiscountBadge,
    });
  }

  return <HomeSectionButton label={label} items={preview} onPress={openCollection} plain={plain} />;
}

export function HomeCategoryButton({ title, categoryId, preview, products }: {
  title: string;
  categoryId: string;
  preview: Product[];
  products: Product[];
}) {
  useLanguageRender();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  // The category page holds the whole category, so there is always more to
  // see than the rail's picks; only an empty rail has no button.
  return <HomeSectionButton hasMore={preview.length > 0 || products.length > 0} label={translateUI("home.section.seeAllProducts", undefined, "See all products")}
    accessibilityLabel={translateUI("ui.bc9f6e64fddd13f2", {value1: title}, "See all {value1}")} items={preview.length ? preview : products}
    onPress={() => navigation.navigate('CategoryDetail', { categoryId, label: title })} />;
}
