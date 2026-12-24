import { StyleSheet, View } from 'react-native';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
export function AddressDetailsField({label,value,onChange,maxLength=150,phone=false,disabled=false}:{label:string;value:string;onChange:(value:string)=>void;maxLength?:number;phone?:boolean;disabled?:boolean}){
 return <View style={styles.field}>
  {(!!value||phone)&&<Text style={styles.label}>{translateCopy(label)}</Text>}
  <View style={styles.row}>
   {phone&&<Text style={styles.prefix}>+91</Text>}
   <TextInput accessibilityLabel={translateCopy(label)} placeholder={translateCopy(label)} value={value} onChangeText={onChange} editable={!disabled}
    maxLength={phone?14:maxLength} keyboardType={phone?'phone-pad':'default'} autoCapitalize={phone?'none':'words'} autoCorrect={false}
    placeholderTextColor="#737B91" style={styles.input} textContentType={phone?'telephoneNumber':'none'}/>
  </View>
 </View>;
}
const styles=StyleSheet.create({
 field:{minHeight:54,borderRadius:16,backgroundColor:'#F5F6F9',paddingHorizontal:13,paddingVertical:8,justifyContent:'center',flex:1},
 label:{fontFamily:APP_FONT.regular,fontSize:11,lineHeight:15,color:'#737B91',marginBottom:1},row:{flexDirection:'row',alignItems:'center',gap:9},
 prefix:{fontFamily:APP_FONT.semibold,fontSize:15,color:'#141923'},input:{flex:1,minWidth:0,padding:0,minHeight:28,fontFamily:APP_FONT.regular,fontSize:14,color:'#141923',includeFontPadding:false},
});
