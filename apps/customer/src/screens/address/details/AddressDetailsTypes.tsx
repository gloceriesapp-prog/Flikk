import { Briefcase01Icon, Home01Icon, Location04Icon } from '@hugeicons/core-free-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/AppIcon';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
const presets=[{label:'Home',icon:Home01Icon},{label:'Work',icon:Briefcase01Icon},{label:'Other',icon:Location04Icon}];
export function AddressDetailsTypes({value,onChange,disabled}:{value:string;onChange:(value:string)=>void;disabled:boolean}){
 return <View style={styles.row}>{presets.map(preset=><Pressable key={preset.label} accessibilityRole="radio" accessibilityLabel={translateCopy(preset.label)} accessibilityState={{selected:value===preset.label,disabled}} disabled={disabled} onPress={()=>onChange(preset.label)} style={[styles.option,value===preset.label&&styles.active]}>
  <AppIcon icon={preset.icon} size={20} color={value===preset.label?'#FFFFFF':'#3C465C'}/><Text style={[styles.label,value===preset.label&&{color:'#FFFFFF'}]}>{translateCopy(preset.label)}</Text>
 </Pressable>)}</View>;
}
const styles=StyleSheet.create({row:{flexDirection:'row',gap:8},option:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,minHeight:44,borderRadius:13,borderWidth:1,borderColor:'#EEEFF4',backgroundColor:'#FFFFFF'},active:{backgroundColor:'#242B3F',borderColor:'#242B3F'},label:{fontFamily:APP_FONT.medium,fontSize:14,color:'#3C465C'}});
