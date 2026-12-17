import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';

export function LocationSelectionSheet({search,children,onClose}:{search:ReactNode;children:ReactNode;onClose:()=>void}) {
 const focused=useIsFocused();
 const insets=useSafeAreaInsets(),{height}=useWindowDimensions();
 if(!focused)return null;
 return <View style={styles.overlay} testID="location-selection-overlay">
  <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Close location selector')} onPress={onClose} style={StyleSheet.absoluteFill}/>
  <View accessibilityViewIsModal style={[styles.panel,{height:Math.min(height*0.8,height-insets.top-20),marginBottom:Math.max(12,insets.bottom)}]}>
   <View style={styles.heading}><Text accessibilityRole="header" style={styles.title}>{translateCopy('Select delivery location')}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Close')} onPress={onClose} style={styles.close}><Text style={styles.closeText}>×</Text></Pressable></View>
   <Text style={styles.notice}>{translateCopy('Changing address may affect cart items. Please review.')}</Text>
   {search}
   <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.content}>{children}</ScrollView>
  </View>
 </View>;
}
const styles=StyleSheet.create({
 overlay:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(0,0,0,0.5)'},panel:{marginHorizontal:12,borderRadius:24,backgroundColor:'#F8F8FB',paddingHorizontal:14,paddingTop:16,overflow:'hidden'},
 heading:{flexDirection:'row',alignItems:'center',gap:8},title:{flex:1,fontFamily:APP_FONT.bold,fontSize:18,lineHeight:24,color:'#1B2027'},close:{width:32,height:40,alignItems:'center',justifyContent:'center'},closeText:{fontSize:26,color:'#737B91'},
 notice:{fontFamily:APP_FONT.regular,fontSize:13,lineHeight:19,color:'#F16B00',marginTop:3,marginBottom:14},scroll:{flex:1,marginTop:14},content:{gap:16,paddingBottom:24},
});
