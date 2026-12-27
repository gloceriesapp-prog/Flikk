import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { PencilEdit01Icon, SecurityCheckIcon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../components/AppIcon';
import { LinearGradient } from 'expo-linear-gradient';
import { CART_COLORS, cartStyles } from '../cartStyles';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy, translateUI } from '../../../features/language/translate';
import { actionColors } from '../../../theme/tokens';
import { APP_FONT } from '../../../theme/fonts';
import { useCartStore } from '../../../store/useCartStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { CheckoutCheckbox } from '../delivery-preferences/CheckoutCheckbox';
import { CheckoutTextEditor } from '../delivery-preferences/CheckoutTextEditor';
const OPTIONS=[{amount:10,emoji:'🥐'},{amount:15,emoji:'🍕'},{amount:20,emoji:'🍔'}];
export function RiderTipCard(){
 const tip=useCartStore(state=>state.tipAmount),setTip=useCartStore(state=>state.setTipAmount);
 const customerId=useAuthStore(state=>state.customerId);
 const [preference,setPreference]=useState<{owner:string|null;amount:number|null}>({owner:null,amount:null});
 const [editing,setEditing]=useState(false),[draft,setDraft]=useState(''),[error,setError]=useState(''),[saving,setSaving]=useState(false);
 const saved=preference.owner===customerId?preference.amount:null;
 useEffect(()=>{
  let active=true;
  if(!customerId)return;
  AsyncStorage.getItem(`checkout-tip-suggestion:${customerId}`).then(value=>{
   const amount=Number(value);
   if(active)setPreference({owner:customerId,amount:value&&Number.isInteger(amount)&&amount>0&&amount<=500?amount:null});
  }).catch(()=>{});
  return()=>{active=false;};
 },[customerId]);
 async function saveSuggestion(){
  if(!customerId||saving)return;
  if(!tip){setError('Choose a tip amount first.');return;}
  setSaving(true);setError('');
  try{
   const amount=saved===tip?null:tip;
   if(amount)await AsyncStorage.setItem(`checkout-tip-suggestion:${customerId}`,String(amount));
   else await AsyncStorage.removeItem(`checkout-tip-suggestion:${customerId}`);
   setPreference({owner:customerId,amount});
  }catch{setError('Could not save your tip preference. Try again.');}finally{setSaving(false);}
 }
 function applyCustom(){
  if(!/^\d{1,3}$/.test(draft)||Number(draft)>500){setError('Enter a whole-rupee amount from ₹0 to ₹500.');return;}
  setTip(Number(draft));setEditing(false);setError('');
 }
 const custom=tip>0&&!OPTIONS.some(option=>option.amount===tip);
 return <View style={styles.card}>
  <LinearGradient colors={['#FFF8EC', '#FFE6BD']} start={{x:1,y:0}} end={{x:0,y:1}} style={styles.heading}>
   <Text accessibilityRole="header" style={styles.title}>{translateCopy('Thank your delivery rider')}</Text>
   <Text style={styles.subtitle}>{translateCopy('Support your rider by leaving a tip. Your small act of kindness could go a long way.')}</Text>
  </LinearGradient>
  <View style={styles.body}>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.rail} contentContainerStyle={styles.options}>
   {OPTIONS.map(({amount,emoji})=><Pressable key={amount} accessibilityRole="button" accessibilityState={{selected:tip===amount}}
    accessibilityLabel={translateUI('cart.tipAmount',{value1:amount},'Tip ₹{value1}')} onPress={()=>{setTip(tip===amount?0:amount);setError('');}}
    style={[styles.option,tip===amount&&styles.selected]}><Text style={styles.emoji}>{emoji}</Text><Text style={[styles.amount,tip===amount&&styles.selectedText]}>₹{amount}</Text></Pressable>)}
   <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Other tip amount')} accessibilityState={{selected:custom}}
    onPress={()=>{setDraft(custom?String(tip):'');setError('');setEditing(true);}} style={[styles.option,custom&&styles.selected]}>
    <AppIcon icon={PencilEdit01Icon} size={18} color={actionColors.fill}/><Text style={[styles.amount,custom&&styles.selectedText]}>{custom?`₹${tip}`:translateCopy('Custom')}</Text>
   </Pressable>
  </ScrollView>
  <View style={styles.share}><AppIcon icon={SecurityCheckIcon} size={20} color={CART_COLORS.save}/>
   <Text style={styles.shareText}>{translateCopy('100% of the tip amount goes to your delivery rider')}</Text></View>
  {!!customerId&&<CheckoutCheckbox checked={!!tip&&saved===tip} disabled={saving} label="Save this option for future orders" onPress={()=>void saveSuggestion()}/>}
  {!!saved&&<Pressable accessibilityRole="button" onPress={()=>setTip(tip===saved?0:saved)}><Text style={styles.hint}>{translateUI('cart.savedTip',{value1:saved},'Saved tip ₹{value1} · tap to apply or remove. Never added automatically.')}</Text></Pressable>}
  {!!error&&!editing&&<Text style={styles.error}>{translateCopy(error)}</Text>}
  <CheckoutTextEditor visible={editing} title="Enter tip amount (₹)" value={draft} onChange={setDraft} onClose={()=>{setEditing(false);setError('');}} onSave={applyCustom} numeric error={error}/>
  </View>
 </View>;
}
const styles=StyleSheet.create({
 card:{...cartStyles.card,padding:3},heading:{borderRadius:13,padding:13,paddingBottom:20,gap:4},body:{padding:13,gap:12},
 title:cartStyles.title,subtitle:{fontFamily:APP_FONT.regular,fontSize:14,lineHeight:19,color:CART_COLORS.body},
 rail:{marginHorizontal:-16},options:{paddingHorizontal:16,gap:9},
 option:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,minHeight:40,minWidth:69,paddingHorizontal:13,borderWidth:1,borderColor:CART_COLORS.line,borderRadius:12,backgroundColor:CART_COLORS.card},
 emoji:{fontSize:17},amount:{fontFamily:APP_FONT.semibold,fontSize:14,color:CART_COLORS.body},selected:{borderColor:actionColors.fill,backgroundColor:actionColors.soft},selectedText:{color:actionColors.fill},
 share:{flexDirection:'row',alignItems:'center',gap:8},shareText:{flex:1,fontFamily:APP_FONT.regular,fontSize:12.5,lineHeight:17,color:CART_COLORS.title},
 hint:{fontFamily:APP_FONT.regular,fontSize:11,lineHeight:16,color:CART_COLORS.muted},error:{fontSize:12,color:'#B42318'},
});
