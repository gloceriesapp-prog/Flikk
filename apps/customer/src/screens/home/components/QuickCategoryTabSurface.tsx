import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

// The active tab flares into the white content beneath it; its layout slot
// stays identical to every other tab, so selection never enlarges the card.
export function QuickCategoryTabSurface({width,selected=false}:{width:number;selected?:boolean}) {
 const [height,setHeight]=useState(68);
 const w=Math.max(0,width+22);
 const path=`M0 ${height} C6.63 ${height} 12 ${height-5.37} 12 ${height-12} V18 Q12 0 30 0 H${w-30} Q${w-12} 0 ${w-12} 18 V${height-12} C${w-12} ${height-5.37} ${w-6.63} ${height} ${w} ${height} Z`;
 return <View pointerEvents="none" testID={selected?'quick-tab-active-card':'quick-tab-card'}
  onLayout={event=>{const next=event.nativeEvent.layout.height;if(next>0)setHeight(previous=>Math.abs(previous-next)<0.5?previous:next);}}
  style={[styles.card,{width:Math.max(0,width-2)},!selected&&styles.inactive]}>
   {selected&&<Svg width={w} height={height} style={{position:'absolute',left:-12,top:0}}><Path d={path} fill="#FFFFFF" stroke="none"/></Svg>}
 </View>;
}
const styles=StyleSheet.create({
 card:{position:'absolute',left:1,top:4,bottom:0,borderTopLeftRadius:18,borderTopRightRadius:18},
 // See-through white over the green header (#476D5D on #00351E).
 inactive:{backgroundColor:'rgba(255,255,255,0.28)',borderBottomLeftRadius:0,borderBottomRightRadius:0},
});
