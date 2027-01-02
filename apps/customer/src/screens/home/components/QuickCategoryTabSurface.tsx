import { Platform, StyleSheet, View } from 'react-native';
import { useHomeHeaderThemeStore } from '../header-theme/homeHeaderTheme';
import { useCampaignTintStore } from '../campaign-cards/campaignTintStore';
import { ANDROID_QUICK_TAB } from '../quick-tab-icons/policy';

// Tabs on the green header: see-through white tiles with rounded tops that sit
// flush on the content below. The picked tab is a lighter tile with a short
// white bar along its bottom edge; HomeCategoryTabs positions it at the selected tab.
export const QUICK_TAB_GAP = 5;
// On a light (pastel) header the tiles are whiter and the bar dark, so both still show.
export function QuickCategoryTabSurface({width,selected=false,light=false}:{width:number;selected?:boolean;light?:boolean}) {
 const android=Platform.OS==='android';
 // The deal grid's header has no tiles, only a bar under the picked tab.
 const skin=useCampaignTintStore(state=>!!state.skin);
 const sky=useHomeHeaderThemeStore(state=>!!state.sky);
 const flat=skin||sky;
 return <View pointerEvents="none" testID={selected?'quick-tab-active-card':'quick-tab-card'}
  style={[styles.card,android&&styles.androidCard,{width:Math.max(0,width-(android?ANDROID_QUICK_TAB.gap:QUICK_TAB_GAP))},selected?(light?styles.lightActive:android?styles.androidActive:styles.active):(light?styles.lightInactive:android?styles.androidInactive:styles.inactive),flat&&styles.flat]}>
   {selected&&<View testID="quick-tab-underline" style={[styles.underline,android&&styles.androidUnderline,light&&styles.lightUnderline,flat&&styles.flatUnderline]}/>}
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
 // Android: tiles start at the screen edge, fill the row and carry a flat tint.
 androidCard:{left:0,top:0,borderTopLeftRadius:ANDROID_QUICK_TAB.radius,borderTopRightRadius:ANDROID_QUICK_TAB.radius},
 androidInactive:{backgroundColor:ANDROID_QUICK_TAB.inactive},
 androidActive:{backgroundColor:ANDROID_QUICK_TAB.active},
 androidUnderline:{height:ANDROID_QUICK_TAB.underlineHeight},
 flat:{backgroundColor:'transparent'},
 flatUnderline:{height:4},
});
