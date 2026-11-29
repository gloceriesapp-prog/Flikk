import { ScrollView, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../navigation/types';
import { ScreenStatusBar } from '../../components/ScreenStatusBar';
import { CategoryDetailHeader } from '../category-detail/components/CategoryDetailHeader';
import { PreorderTabContent } from '../home/preorders/PreorderTabContent';

// Bottom navigation opens the existing live booking catalogue, not a blank page.
export function PreOrderScreen({ navigation }: NativeStackScreenProps<AppStackParamList, 'PreOrder'>) {
  return <View className="flex-1 bg-white pt-safe">
    <ScreenStatusBar style="dark" />
    <CategoryDetailHeader title="Pre-order" onBack={() => navigation.goBack()} onSearch={() => navigation.navigate('Search')} />
    <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
      <PreorderTabContent />
    </ScrollView>
  </View>;
}
