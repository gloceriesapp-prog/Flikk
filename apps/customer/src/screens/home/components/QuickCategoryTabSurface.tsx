import {StyleSheet,View} from 'react-native';

export function QuickCategoryTabSurface({width,selected=false,background='#B4C4BD',activeBackground='#D0DCD6'}:{width:number;selected?:boolean;background?:string;activeBackground?:string}){
 return <View pointerEvents="none" testID={selected?'quick-tab-active-card':'quick-tab-card'} style={[styles.card,{width:Math.max(0,width-2)},{backgroundColor:selected?activeBackground:background}]}/>;
}
const styles=StyleSheet.create({
 card:{position:'absolute',left:1,top:4,bottom:0,borderTopLeftRadius:18,borderTopRightRadius:18,borderBottomLeftRadius:0,borderBottomRightRadius:0},
});
