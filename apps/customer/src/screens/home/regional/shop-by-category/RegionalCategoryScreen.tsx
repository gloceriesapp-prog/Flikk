import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { Pressable, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../../navigation/types';
import { GroceryCollectionScreen } from '../../groceries/components/GroceryCollectionScreen';
import { findRegionalCategory } from './data';

type Props = NativeStackScreenProps<AppStackParamList, 'RegionalCategory'>;

export function RegionalCategoryScreen({ navigation, route }: Props) {
  useLanguageRender();
  const category = findRegionalCategory(route.params.categoryId);
  if (!category) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-white px-6">
        <Text className="text-center text-ink/60">{translateUI("ui.e83ec4e9ed8638cd", undefined, "This category is unavailable.")}</Text>
        <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} className="min-h-11 justify-center px-5"><Text className="font-semibold text-[#155DFC]">{translateUI("ui.6aadac2f2b7a6b8e", undefined, "Go back")}</Text></Pressable>
      </View>
    );
  }
  return <GroceryCollectionScreen title={category.title} groups={category.groups} />;
}
