import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLanguageRender } from '../../../features/language/translate';
import { useCollectionBottomPadding } from '../../../navigation/home/useCollectionBottomPadding';
import type { AppStackParamList } from '../../../navigation/types';
import { CategoryDetailContent } from '../../category-detail/CategoryDetailScreen';
import { MEAT_GROUPS, MEAT_PAGE_IDS } from './meatGroups';
import { useMeatGroups } from './useMeatGroups';

type Props = NativeStackScreenProps<AppStackParamList, 'MeatGroup'>;

// A Meat tile's page: the category page, with the tile's groups as its sidebar.
export function MeatGroupScreen({ navigation, route }: Props) {
  useLanguageRender();
  const productBottomPadding = useCollectionBottomPadding(64);
  const { groups, isPending } = useMeatGroups();
  const group = groups.find(item => item.key === route.params.group) ?? groups[0]!;
  return (
    <CategoryDetailContent
      key={group.key}
      categoryId={MEAT_PAGE_IDS[0]!}
      label={MEAT_GROUPS.find(item => item.key === group.key)!.title}
      groups={group.sidebar}
      groupsLoading={isPending}
      productBottomPadding={productBottomPadding}
      onBack={() => navigation.goBack()}
      onSearch={() => navigation.navigate('Search')}
    />
  );
}
