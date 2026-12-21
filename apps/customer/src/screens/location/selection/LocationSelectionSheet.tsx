import type { ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import { AndroidLocationSheetClose } from './AndroidLocationSheetClose';
import { useLocationPanelLayout } from './useLocationPanelLayout';

export function LocationSelectionSheet({search,children,onClose,title='Select delivery location',notice}:{search:ReactNode;children:ReactNode;onClose:()=>void;title?:string;notice?:string}) {
 const focused=useIsFocused();
 const android=Platform.OS==='android';
 const panelLayout=useLocationPanelLayout();
 if(!focused)return null;
 return <Modal testID="location-selection-modal" visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
 <View style={styles.overlay} testID="location-selection-overlay">
  <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Close location selector')} onPress={onClose} style={StyleSheet.absoluteFill}/>
  {android&&<AndroidLocationSheetClose top={panelLayout.marginTop} onClose={onClose}/>}
  <View accessibilityViewIsModal style={[styles.panel,android&&styles.androidPanel,panelLayout]}>
   <View style={styles.heading}><Text accessibilityRole="header" style={styles.title}>{translateCopy(title)}</Text>
    {!android&&<Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Close')} onPress={onClose} style={styles.close}><Text style={styles.closeText}>×</Text></Pressable>}</View>
   {notice?<Text style={styles.notice}>{translateCopy(notice)}</Text>:null}
   {search}
   <ScrollView keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.content}>{children}</ScrollView>
  </View>
 </View>
 </Modal>;
}
const styles=StyleSheet.create({
 overlay:{flex:1,justifyContent:'flex-start',backgroundColor:'rgba(0,0,0,0.5)'},panel:{marginHorizontal:12,borderRadius:24,backgroundColor:'#F8F8FB',paddingHorizontal:14,paddingTop:16,overflow:'hidden'},
 androidPanel:{marginHorizontal:0,borderRadius:0,borderTopLeftRadius:20,borderTopRightRadius:20,paddingTop:18,paddingHorizontal:14},
 heading:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:8},title:{flex:1,fontFamily:APP_FONT.bold,fontSize:18,lineHeight:24,color:'#1B2027'},close:{width:32,height:40,alignItems:'center',justifyContent:'center'},closeText:{fontSize:26,color:'#737B91'},
 notice:{fontFamily:APP_FONT.regular,fontSize:13,lineHeight:19,color:'#F16B00',marginTop:3,marginBottom:14},scroll:{flexGrow:0,flexShrink:1,marginTop:14},content:{gap:16,paddingBottom:24},
});
