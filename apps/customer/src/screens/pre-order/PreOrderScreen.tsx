import { translateUI, useLanguageRender } from "../../features/language/translate";
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCartStore, selectCartTotalQuantity } from '../../store/useCartStore';
import { CART_BAR_CLEARANCE } from '../../components/CartBar/layout';
import { ScrollView, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../navigation/types';
import { ScreenStatusBar } from '../../components/ScreenStatusBar';
import { CategoryDetailHeader } from '../category-detail/components/CategoryDetailHeader';
import { PreorderTabContent } from '../home/preorders/PreorderTabContent';

// Bottom navigation opens the existing live booking catalogue, not a blank page.
export function PreOrderScreen({ navigation }: NativeStackScreenProps<AppStackParamList, 'PreOrder'>) {
  useLanguageRender();
  const insets = useSafeAreaInsets();
  const quantity = useCartStore(selectCartTotalQuantity);
  return <View className="flex-1 bg-white pt-safe">
    <ScreenStatusBar style="dark" />
    <CategoryDetailHeader title={translateUI("ui.5039fa855b847144", undefined, "Pre-order")} onBack={() => navigation.goBack()} onSearch={() => navigation.navigate('Search')} />
    <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 96 + (quantity > 0 ? CART_BAR_CLEARANCE : 0) }}>
      <PreorderTabContent />
    </ScrollView>
  </View>;
}
