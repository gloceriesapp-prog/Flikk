import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import { darkCard } from '../../../theme/tokens';
export function AddressDetailsField({label,value,onChange,maxLength=150,phone=false,required=false,disabled=false}:{label:string;value:string;onChange:(value:string)=>void;maxLength?:number;phone?:boolean;required?:boolean;disabled?:boolean}){
 const [focused,setFocused]=useState(false);
 const text=translateCopy(label);
 // The label moves above the value while typing, so it never disappears.
 const raised=focused||!!value||phone;
 return <View style={[styles.field,focused&&styles.focused]}>
  {raised&&<Text style={styles.label}>{text}{required&&<Text style={styles.star}> *</Text>}</Text>}
  <View style={styles.row}>
   {phone&&<Text style={styles.prefix}>+91</Text>}
   <TextInput accessibilityLabel={text} placeholder={raised?'':required?`${text} *`:text} value={value} onChangeText={onChange} editable={!disabled}
    onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} cursorColor={darkCard.focus} selectionColor={darkCard.label} keyboardAppearance="dark"
    maxLength={phone?14:maxLength} keyboardType={phone?'phone-pad':'default'} autoCapitalize={phone?'none':'words'} autoCorrect={false}
    placeholderTextColor={darkCard.label} style={styles.input} textContentType={phone?'telephoneNumber':'none'}/>
  </View>
 </View>;
}
const styles=StyleSheet.create({
 field:{minHeight:60,borderRadius:16,backgroundColor:darkCard.field,borderWidth:1.5,borderColor:darkCard.border,paddingHorizontal:14,paddingVertical:8,justifyContent:'center'},
 focused:{borderColor:darkCard.focus},
 label:{fontFamily:APP_FONT.medium,fontSize:12,lineHeight:16,color:darkCard.label,marginBottom:2},star:{color:darkCard.required},row:{flexDirection:'row',alignItems:'center',gap:10},
 prefix:{fontFamily:APP_FONT.bold,fontSize:16,color:darkCard.text},input:{flex:1,minWidth:0,padding:0,minHeight:28,fontFamily:APP_FONT.semibold,fontSize:16,color:darkCard.text,includeFontPadding:false},
});
