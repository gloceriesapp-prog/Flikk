import { Briefcase01Icon, Home01Icon, Location04Icon } from '@hugeicons/core-free-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/AppIcon';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import { darkCard } from '../../../theme/tokens';
const presets=[{label:'Home',icon:Home01Icon},{label:'Work',icon:Briefcase01Icon},{label:'Other',icon:Location04Icon}];
export function AddressDetailsTypes({value,onChange,disabled}:{value:string;onChange:(value:string)=>void;disabled:boolean}){
 return <View style={styles.row}>{presets.map(preset=><Pressable key={preset.label} accessibilityRole="radio" accessibilityLabel={translateCopy(preset.label)} accessibilityState={{selected:value===preset.label,disabled}} disabled={disabled} onPress={()=>onChange(preset.label)} style={[styles.option,value===preset.label&&styles.active]}>
  <AppIcon icon={preset.icon} size={20} color={value===preset.label?darkCard.card:darkCard.text}/><Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.label,value===preset.label&&{color:darkCard.card}]}>{translateCopy(preset.label)}</Text>
 </Pressable>)}</View>;
}
const styles=StyleSheet.create({row:{flexDirection:'row',gap:8},option:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,minHeight:46,borderRadius:14,borderWidth:1,borderColor:darkCard.border,backgroundColor:darkCard.field},active:{backgroundColor:'#FFFFFF',borderColor:'#FFFFFF'},label:{fontFamily:APP_FONT.semibold,fontSize:15,color:darkCard.text}});
