import { useEffect, useRef } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { SubCategorySidebarItem } from './SubCategorySidebarItem';
import { CATEGORY_RAIL_ITEM_HEIGHT, categoryRailWidth } from '../categoryLayout';
import type { DetailSubCategory } from '../types';

export function SubCategorySidebar({ items, selectedId, onSelect, bottomPadding = 24, loading=false }: { items: DetailSubCategory[]; selectedId: string; onSelect: (id: string) => void; bottomPadding?: number; loading?:boolean }) {
  const { width } = useWindowDimensions();
  const rail = useRef<ScrollView>(null);
  const index = items.findIndex(item => item.id === selectedId);
  useEffect(() => { if (index >= 0) rail.current?.scrollTo({ y: Math.max(0, (index - 1) * CATEGORY_RAIL_ITEM_HEIGHT), animated: false }); }, [index]);
  return <View testID="category-sidebar" style={{ width: categoryRailWidth(width), borderRightWidth: 1, borderRightColor: '#F0F1F3', backgroundColor: '#FFFFFF' }}>
    <ScrollView ref={rail} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottomPadding, paddingTop: 4 }}>
      {items.map(item => <SubCategorySidebarItem key={item.id} subCategory={item} isSelected={item.id === selectedId} onPress={() => onSelect(item.id)} />)}
      {loading&&<View accessibilityRole="progressbar" accessibilityLabel="Loading subcategories" accessibilityState={{busy:true}}>{[0,1,2].map(index=><View key={index} style={{height:CATEGORY_RAIL_ITEM_HEIGHT,alignItems:'center',gap:8,paddingTop:7}}><View style={{width:50,height:58,borderRadius:13,backgroundColor:'#F1F2F4'}}/><View style={{width:44,height:10,borderRadius:4,backgroundColor:'#F1F2F4'}}/></View>)}</View>}
    </ScrollView>
  </View>;
}
