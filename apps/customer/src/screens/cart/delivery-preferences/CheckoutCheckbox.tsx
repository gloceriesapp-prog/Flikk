import { Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { actionColors } from '../../../theme/tokens';
import { APP_FONT } from '../../../theme/fonts';
export function CheckoutCheckbox({checked,label,disabled=false,onPress}:{checked:boolean;label:string;disabled?:boolean;onPress:()=>void}) {
 return <Pressable accessibilityRole="checkbox" accessibilityLabel={translateCopy(label)} accessibilityState={{checked,disabled}} disabled={disabled} onPress={onPress} style={[styles.row,disabled&&{opacity:0.5}]}>
   <View style={[styles.box,checked&&{backgroundColor:actionColors.fill,borderColor:actionColors.fill}]}>{checked&&<Text style={styles.tick}>✓</Text>}</View>
   <Text style={styles.label}>{translateCopy(label)}</Text>
 </Pressable>;
}
const styles=StyleSheet.create({
 row:{flexDirection:'row',alignItems:'center',gap:9,minHeight:44},box:{width:18,height:18,borderWidth:1.5,borderColor:'#303540',borderRadius:4,alignItems:'center',justifyContent:'center'},
 tick:{color:'#FFFFFF',fontSize:13,lineHeight:16,fontFamily:APP_FONT.bold},label:{flex:1,fontFamily:APP_FONT.medium,fontSize:13,color:'#303540',lineHeight:18},
});
