import type { ReactNode } from 'react';
import { Modal, ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { KeyboardAvoidingView, KeyboardAwareScrollView, useKeyboardState } from 'react-native-keyboard-controller';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { IconlyChevronLeft } from '../../../components/icons/IconlyChevronLeft';
import { APP_FONT } from '../../../theme/fonts';
import { actionColors, darkCard } from '../../../theme/tokens';
export function AddressDetailsSheet({children,canSave,saving,onSave,onBack,saveLabel}:{children:ReactNode;canSave:boolean;saving:boolean;onSave:()=>void;onBack:()=>void;saveLabel?:string}){
 const focused=useIsFocused();
 const keyboardVisible=useKeyboardState(state=>state.isVisible);
 const insets=useSafeAreaInsets(),{height}=useWindowDimensions();
 if(!focused)return null;
 return <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={()=>{if(!saving)onBack();}}>
 <View style={styles.overlay} testID="address-details-overlay">
  <KeyboardAvoidingView behavior="padding" automaticOffset style={[styles.keyboardFrame,{paddingTop:insets.top+12}]}><View testID="address-details-sheet" style={[styles.sheet,{maxHeight:height-insets.top-24,marginBottom:keyboardVisible?6:Math.max(8,insets.bottom)}]} accessibilityViewIsModal>
   <View style={styles.header}>
    <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Go back')} disabled={saving} onPress={onBack} style={styles.back}><IconlyChevronLeft size={22} color="#141923"/></Pressable>
    <Text accessibilityRole="header" style={styles.title}>{translateCopy('Address Details')}</Text><View style={{width:36}}/>
   </View>
   <KeyboardAwareScrollView testID="address-details-scroll" style={styles.scroll} contentContainerStyle={[styles.content,keyboardVisible&&{paddingBottom:8}]} keyboardShouldPersistTaps="handled" keyboardDismissMode="none" bottomOffset={4} extraKeyboardSpace={0} disableScrollOnKeyboardHide>{children}</KeyboardAwareScrollView>
   <View style={[styles.footer,keyboardVisible&&{paddingBottom:6}]} >
    <Pressable accessibilityRole="button" accessibilityLabel={translateCopy(saveLabel??'Save address')} accessibilityState={{disabled:!canSave||saving,busy:saving}} disabled={!canSave||saving} onPress={onSave} style={[styles.save,(!canSave||saving)&&{opacity:0.5}]}>
     {saving?<ActivityIndicator color="#FFFFFF"/>:<Text style={styles.saveText}>{translateCopy(saveLabel??'Save')}</Text>}
    </Pressable>
   </View>
  </View></KeyboardAvoidingView>
 </View>
 </Modal>;
}
const styles=StyleSheet.create({overlay:{flex:1,backgroundColor:'rgba(0,0,0,0.5)',justifyContent:'flex-end'},keyboardFrame:{flex:1,justifyContent:'flex-end'},sheet:{flex:1,marginHorizontal:12,borderRadius:28,backgroundColor:darkCard.sheet,overflow:'hidden',flexShrink:1},header:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:14,paddingVertical:9},back:{width:36,height:40,borderRadius:20,alignItems:'center',justifyContent:'center',backgroundColor:'#FFFFFF'},title:{flex:1,textAlign:'center',fontFamily:APP_FONT.bold,fontSize:22,lineHeight:28,color:'#171C2E'},scroll:{flex:1},content:{paddingHorizontal:12,paddingBottom:16,gap:12},footer:{backgroundColor:darkCard.sheet,padding:12},save:{minHeight:54,borderRadius:28,backgroundColor:actionColors.fill,alignItems:'center',justifyContent:'center'},saveText:{fontFamily:APP_FONT.bold,fontSize:18,color:'#FFFFFF'}});
