import { ScrollView, View, Pressable, StyleSheet } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import type { DetailSubCategory } from '../types';

// Filters within the current category screen, never navigation destinations.
export function SubCategoryChips({ items, selectedId, onSelect }: { items: DetailSubCategory[]; selectedId: string; onSelect:(id:string)=>void }) {
  return <View testID="category-filter-chips" style={styles.root}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {items.map(item=><Pressable key={item.id} accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{ selected:item.id===selectedId }}
        onPress={()=>onSelect(item.id)} style={({pressed})=>[styles.chip,item.id===selectedId&&styles.selected,pressed&&styles.pressed]}>
        <Text numberOfLines={1} style={[styles.label,item.id===selectedId&&styles.selectedLabel]}>{item.label}</Text>
      </Pressable>)}
    </ScrollView>
  </View>;
}
const styles=StyleSheet.create({
 root:{backgroundColor:'#FFFFFF',borderBottomWidth:1,borderBottomColor:'#F0F1F3'},
 row:{paddingHorizontal:14,paddingVertical:10,gap:8},
 chip:{minHeight:40,paddingHorizontal:16,borderRadius:20,borderWidth:1,borderColor:'#E5E7EB',backgroundColor:'#F7F8FA',alignItems:'center',justifyContent:'center'},
 selected:{backgroundColor:'#FFF0F4',borderColor:'#F81947'},
 label:{fontFamily:APP_FONT.semibold,fontSize:13,lineHeight:18,color:'#454B56'},
 selectedLabel:{color:'#F81947'},pressed:{opacity:0.7},
});
