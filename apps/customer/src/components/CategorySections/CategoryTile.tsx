import { useContentText } from '../../features/language/content/ContentText';
import { Pressable } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { CategoryTileContent } from './CategoryTileContent';
import type { AppStackParamList } from '../../navigation/types';
import type { RemoteCategory } from './useCategorySections';

export { CATEGORY_TILE_BG } from './CategoryTileContent';

interface Props {
  category: RemoteCategory;
  // Replaces opening the category, e.g. where nothing can be ordered yet.
  onPress?: (category: RemoteCategory) => void;
}

// One flat light grey behind every category photo (the earlier tile grey),
// so cut-out product art reads cleanly on any category.


export function CategoryTile({ category, onPress }: Props) {
  const displayName = useContentText('category', category.id, 'name', category.name);
  const navigation =
    useNavigation<NativeStackNavigationProp<AppStackParamList>>();

  return (
    <Pressable
      onPress={() =>
        onPress
          ? onPress(category)
          : navigation.navigate('CategoryDetail', { categoryId: category.id, label: category.name })
      }
      className="w-full"
    >
      <CategoryTileContent title={displayName} imageUrl={category.imageUrl} />
    </Pressable>
  );
}