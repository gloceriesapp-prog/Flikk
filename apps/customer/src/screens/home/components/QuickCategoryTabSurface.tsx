import { StyleSheet, View } from 'react-native';

// Tabs on the green header: see-through white tiles with rounded tops that sit
// flush on the content below. The picked tab is a lighter tile with a short
// white bar along its bottom edge; HomeCategoryTabs positions it at the selected tab.
export const QUICK_TAB_GAP = 5;
// On a light (pastel) header the tiles are whiter and the bar dark, so both still show.
export function QuickCategoryTabSurface({width,selected=false,light=false}:{width:number;selected?:boolean;light?:boolean}) {
 return <View pointerEvents="none" testID={selected?'quick-tab-active-card':'quick-tab-card'}
  style={[styles.card,{width:Math.max(0,width-QUICK_TAB_GAP)},selected?(light?styles.lightActive:styles.active):(light?styles.lightInactive:styles.inactive)]}>
   {selected&&<View testID="quick-tab-underline" style={[styles.underline,light&&styles.lightUnderline]}/>}
 </View>;
}
const styles=StyleSheet.create({
 card:{position:'absolute',left:QUICK_TAB_GAP/2,top:4,bottom:0,borderTopLeftRadius:15,borderTopRightRadius:15,alignItems:'center',justifyContent:'flex-end'},
 // Translucent tiles keep the shared reference hue. The selected tile
 // layers a stronger white tint above the faint unselected surface.
 inactive:{backgroundColor:'rgba(255,255,255,0.1)'},
 active:{backgroundColor:'rgba(255,255,255,0.37)'},
 lightInactive:{backgroundColor:'rgba(255,255,255,0.25)'},
 lightActive:{backgroundColor:'rgba(255,255,255,0.8)'},
 lightUnderline:{backgroundColor:'#101C10'},
 underline:{width:'60%',height:2.5,borderTopLeftRadius:2,borderTopRightRadius:2,backgroundColor:'#FFFFFF'},
});
