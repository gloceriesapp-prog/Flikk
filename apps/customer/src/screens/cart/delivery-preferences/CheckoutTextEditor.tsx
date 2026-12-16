import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import { actionColors } from '../../../theme/tokens';
export function CheckoutTextEditor({visible,title,value,onChange,onClose,onSave,numeric=false,error}:{visible:boolean;title:string;value:string;onChange:(value:string)=>void;onClose:()=>void;onSave:()=>void;numeric?:boolean;error?:string}) {
  return <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'} style={styles.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel={translateCopy('Close editor')}/>
      <View style={styles.card} accessibilityViewIsModal>
        <Text accessibilityRole="header" style={styles.title}>{translateCopy(title)}</Text>
        <TextInput autoFocus value={value} onChangeText={onChange} multiline={!numeric} keyboardType={numeric?'number-pad':'default'}
          maxLength={numeric?3:300} placeholder={translateCopy(title)} accessibilityLabel={translateCopy(title)} style={[styles.input,!numeric&&{minHeight:100,textAlignVertical:'top'}]}/>
        {!!error&&<Text style={styles.error}>{translateCopy(error)}</Text>}
        <View style={styles.actions}>
          <Pressable onPress={onClose} style={styles.cancel} accessibilityRole="button"><Text style={styles.cancelText}>{translateCopy('Cancel')}</Text></Pressable>
          <Pressable onPress={onSave} style={styles.save} accessibilityRole="button"><Text style={styles.saveText}>{translateCopy('Done')}</Text></Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}
const styles=StyleSheet.create({
 overlay:{flex:1,justifyContent:'center',backgroundColor:'rgba(0,0,0,0.5)',padding:24},
 card:{backgroundColor:'#FFFFFF',borderRadius:24,padding:20,gap:14},
 title:{fontFamily:APP_FONT.bold,fontSize:20,color:'#1B2027'},
 input:{borderWidth:1,borderColor:'#DADCE4',borderRadius:12,padding:12,fontFamily:APP_FONT.regular,fontSize:16,color:'#1B2027'},
 error:{fontSize:13,color:'#B42318'},actions:{flexDirection:'row',justifyContent:'flex-end',gap:12},
 cancel:{minHeight:44,paddingHorizontal:16,justifyContent:'center'},cancelText:{fontFamily:APP_FONT.semibold,color:'#626774'},
 save:{minHeight:44,paddingHorizontal:22,justifyContent:'center',backgroundColor:actionColors.fill,borderRadius:12},saveText:{fontFamily:APP_FONT.semibold,color:'#FFFFFF'},
});
