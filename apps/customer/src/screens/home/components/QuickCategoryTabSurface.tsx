import { StyleSheet, View } from 'react-native';

// Tabs on the green header: see-through white tiles with rounded tops that sit
// flush on the content below. The picked tab is a lighter tile with a short
// white bar along its bottom edge; it slides between tabs (HomeCategoryTabs).
export const QUICK_TAB_GAP = 5;
export function QuickCategoryTabSurface({width,selected=false}:{width:number;selected?:boolean}) {
 return <View pointerEvents="none" testID={selected?'quick-tab-active-card':'quick-tab-card'}
  style={[styles.card,{width:Math.max(0,width-QUICK_TAB_GAP)},selected?styles.active:styles.inactive]}>
   {selected&&<View testID="quick-tab-underline" style={styles.underline}/>}
 </View>;
}
const styles=StyleSheet.create({
 card:{position:'absolute',left:QUICK_TAB_GAP/2,top:4,bottom:0,borderTopLeftRadius:15,borderTopRightRadius:15,alignItems:'center',justifyContent:'flex-end'},
 // White over #00351E gives #476D5D (unpicked). The picked tile slides over an
 // unpicked one, so 0.24 more white lands on #739083.
 inactive:{backgroundColor:'rgba(255,255,255,0.28)'},
 active:{backgroundColor:'rgba(255,255,255,0.24)'},
 underline:{width:'60%',height:2.5,borderTopLeftRadius:2,borderTopRightRadius:2,backgroundColor:'#FFFFFF'},
});
