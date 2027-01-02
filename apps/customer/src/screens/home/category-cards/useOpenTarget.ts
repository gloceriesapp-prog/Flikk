import { useCallback } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { SpotlightTargetType } from '../../../../../../packages/home-content/spotlightCards.js';
import type { AppStackParamList } from '../../../navigation/types';
import { useHomeTabs, type RemoteHomeTab } from '../data/useHomeTabs';
import { useHomePicks } from '../sections/useHomePicks';
import type { MeatGroupKey } from '../meat/meatGroups';
import { VILLAGE_SECTION_ID, type FreshGroupKey } from '../fresh/freshGroups';

export interface HomeTarget { targetType: SpotlightTargetType | 'meat_group' | 'fresh_group'; targetId: string; targetParentId?: string; label: string }

// A built-in tab is linked by its content key (meat, grocery…), others by id.
const findTab = (tabs: RemoteHomeTab[] | undefined, target: string) => tabs?.find((tab) => tab.id === target || tab.contentKey === target);

// Where an admin-chosen Home destination goes, shared by cards and banners.
export function useOpenTarget() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const tabs = useHomeTabs().data;
  const picks = useHomePicks().data;

  // A tab or product list with nothing in it has nowhere to go.
  const canOpen = useCallback(({ targetType, targetId }: HomeTarget) =>
    targetType === 'home_tab' ? !!findTab(tabs, targetId)
      : targetType === 'home_section' ? !!picks?.[targetId]?.length
        : true, [tabs, picks]);

  const open = useCallback(({ targetType, targetId, targetParentId, label }: HomeTarget) => {
    switch (targetType) {
      case 'home_tab': navigation.push('HomeCategory', { tabId: findTab(tabs, targetId)?.id ?? targetId }); break;
      case 'home_section': navigation.navigate('HomeSectionCollection', { title: label, products: picks?.[targetId] ?? [], showDiscountBadge: true }); break;
      case 'subcategory': navigation.navigate('CategoryDetail', { categoryId: targetParentId ?? '', subcategoryId: targetId, label }); break;
      case 'meat_group': navigation.navigate('MeatGroup', { group: targetId as MeatGroupKey }); break;
      case 'fresh_group':
        if (targetId === 'village') navigation.navigate('HomeContentCollection', { tabKey: 'fresh', sectionId: VILLAGE_SECTION_ID });
        else navigation.navigate('FreshGroup', { group: targetId as FreshGroupKey });
        break;
      case 'deal_zone': navigation.navigate('DealZone'); break;
      case 'search': navigation.navigate('Search'); break;
      case 'store_tab': navigation.navigate('Store'); break;
      default: if (targetId) navigation.navigate('CategoryDetail', { categoryId: targetId, label });
    }
  }, [navigation, tabs, picks]);

  return { open, canOpen };
}
