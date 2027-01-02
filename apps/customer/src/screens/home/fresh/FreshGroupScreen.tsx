import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLanguageRender } from '../../../features/language/translate';
import { useCollectionBottomPadding } from '../../../navigation/home/useCollectionBottomPadding';
import type { AppStackParamList } from '../../../navigation/types';
import { CategoryDetailContent } from '../../category-detail/CategoryDetailScreen';
import { freshTabTitle } from '../content/contracts';
import { useHomeContent } from '../content/useHomeContent';
import { FRESH_PAGE_ID } from './freshGroups';
import { useFreshGroups } from './useFreshGroups';

type Props = NativeStackScreenProps<AppStackParamList, 'FreshGroup'>;

// A Fresh card's page: the category page, with the card's groups as its sidebar.
export function FreshGroupScreen({ navigation, route }: Props) {
  useLanguageRender();
  const productBottomPadding = useCollectionBottomPadding(64);
  const { groups, isPending } = useFreshGroups();
  const { data } = useHomeContent();
  const group = groups.find(item => item.key === route.params.group) ?? groups[0]!;
  return (
    <CategoryDetailContent
      key={group.key}
      categoryId={FRESH_PAGE_ID}
      label={freshTabTitle(data?.find(row => row.tabKey === 'fresh')?.content.freshTabs, group.key)}
      groups={group.sidebar}
      groupsLoading={isPending}
      productBottomPadding={productBottomPadding}
      onBack={() => navigation.goBack()}
      onSearch={() => navigation.navigate('Search')}
    />
  );
}
