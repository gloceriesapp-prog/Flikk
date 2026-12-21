import type { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { IconlyArrowLeft } from '../../../components/icons/iconly';
import { APP_FONT } from '../../../theme/fonts';

export function SendScaffold({ title, action, onBack, onContinue, error, footerContent, children }: PropsWithChildren<{title:string;step:string;action:string;onBack:()=>void;onContinue:()=>void;error?:string;footerContent?:React.ReactNode}>) {
  const insets=useSafeAreaInsets();
  return <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={[ui.screen,{paddingTop:insets.top}]}>
    <View style={ui.header}><Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={onBack} hitSlop={12}><IconlyArrowLeft size={23} color="#111111"/></Pressable><Text accessibilityRole="header" style={[ui.title,{fontSize:18}]}>{translateCopy(title)}</Text></View>
    <KeyboardAwareScrollView style={{flex:1,backgroundColor:'#F7F7F9'}} contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled" bottomOffset={24}>{children}</KeyboardAwareScrollView>
    <View style={[ui.footer,{paddingBottom:Math.max(insets.bottom,12)}]}>{footerContent}{!!error&&<Text accessibilityRole="alert" style={[ui.error,{marginBottom:10}]}>{translateCopy(error)}</Text>}<Pressable accessibilityRole="button" onPress={onContinue} style={ui.action}><Text style={ui.actionText}>{translateCopy(action)}</Text></Pressable></View>
  </KeyboardAvoidingView>;
}
export function SendSection({title,children}:PropsWithChildren<{title:string}>) {return <View style={ui.card}><Text accessibilityRole="header" style={ui.title}>{translateCopy(title)}</Text>{children}</View>;}
export const ui=StyleSheet.create({
 screen:{flex:1,backgroundColor:'#FFFFFF'},header:{backgroundColor:'#FFFFFF',paddingHorizontal:22,paddingVertical:16,flexDirection:'row',alignItems:'center',gap:18},step:{fontFamily:APP_FONT.semibold,fontSize:12,color:'#8C6228',textAlign:'center'},
 content:{padding:12,gap:12,paddingBottom:28},card:{padding:16,borderRadius:22,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#EEEEF0',gap:14},
 title:{fontFamily:APP_FONT.semibold,fontSize:18,lineHeight:24,color:'#1A1A1A'},text:{fontFamily:APP_FONT.medium,fontSize:14,lineHeight:21,color:'#555964'},muted:{fontFamily:APP_FONT.medium,fontSize:12,lineHeight:18,color:'#727781'},
 footer:{backgroundColor:'#FFFFFF',padding:16,borderTopWidth:1,borderTopColor:'#EEEEF0'},action:{minHeight:54,borderRadius:16,backgroundColor:'#F81947',alignItems:'center',justifyContent:'center',padding:14},actionText:{fontFamily:APP_FONT.semibold,fontSize:16,color:'#FFFFFF'},
 input:{backgroundColor:'#F7F7F9',borderWidth:1,borderColor:'#EEEEF0',borderRadius:16,padding:14,fontFamily:APP_FONT.semibold,fontSize:14,color:'#1A1A1A',minHeight:50},label:{fontFamily:APP_FONT.semibold,fontSize:13,color:'#555964'},
 row:{flexDirection:'row',alignItems:'center',gap:10},spread:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},chip:{paddingHorizontal:14,paddingVertical:10,borderRadius:14,borderWidth:1,borderColor:'#E5E5E9',backgroundColor:'#FFFFFF'},selected:{backgroundColor:'#FFF0F4',borderColor:'#F81947'},error:{fontFamily:APP_FONT.semibold,fontSize:13,lineHeight:19,color:'#B42318'},
});
