import { useMemo } from 'react';
import { useHomeTabs } from '../../data/useHomeTabs';
import { freshBentoDestination } from './freshBentoDestination';
import { View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../../navigation/types';
import { useHomeContent } from '../../content/useHomeContent';
import { mapContentProduct } from '../../content/productMapping';
import { useNearbyGroceryInventory } from '../../groceries/useNearbyGroceryInventory';
import { BentoCarousel } from '../carousel/BentoCarousel';
import type { BentoPanelContent } from '../carousel/BentoCarouselPanel';
import type { GridCard } from '../api';
import { FRESH_BENTO_CARDS, freshBentoGroups, type FreshBentoId } from './freshBentoGroups';

export function FreshBentoSection() {
  const { width } = useWindowDimensions();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const content = useHomeContent();
  const tabs = useHomeTabs();
  const fresh = useNearbyGroceryInventory('fresh', content.data?.some(r => r.tabKey === 'fresh' && r.content.enabled) ?? false);
  const meat = useNearbyGroceryInventory('meat', content.data?.some(r => r.tabKey === 'meat' && r.content.enabled) ?? false);
  const panels = useMemo(() => {
    const groups = freshBentoGroups(content.data ?? [], fresh.visibleProducts, meat.visibleProducts);
    return Object.fromEntries(FRESH_BENTO_CARDS.map(card => {
      const inventory = card.id === 'fruits-vegetables' ? fresh : meat;
      return [card.id, { products: groups[card.id].map(mapContentProduct), isLoading: content.isPending || inventory.isLoading, isError: content.isError || inventory.isError }];
    })) as Record<FreshBentoId, BentoPanelContent>;
  }, [content.data, content.isPending, content.isError, fresh, meat]);
  const cards: GridCard[] = FRESH_BENTO_CARDS.map(card => ({
    ...card, line: '', tag: '', accent: '#007F80', tagBg: '#FFFFFF', tagText: '#101C10',
    imageUrl: panels[card.id].products[0]?.imageUrl ?? null, imageUrls: [], categories: [], bannerUrl: null,
    target: { type: 'categories', categories: [] },
  }));
  return <View testID="fresh-only-bento" className="mb-10 bg-white">
    <BentoCarousel key={`fresh-only:${width}`} cards={cards} content={panels} slot="fresh-only" width={width}
      onTap={card => {
        const destination = freshBentoDestination(card.id as FreshBentoId, tabs.data, content.data ?? []);
        if (!destination) return;
        if (destination.screen === 'HomeCategory') navigation.navigate(destination.screen, destination.params);
        else navigation.navigate(destination.screen, destination.params);
      }} />
  </View>;
}
