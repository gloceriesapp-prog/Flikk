import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { cartStyles } from '../cartStyles';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy, translateUI } from '../../../features/language/translate';
import { actionColors } from '../../../theme/tokens';
import { APP_FONT } from '../../../theme/fonts';
import { useCartStore } from '../../../store/useCartStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { CheckoutCheckbox } from '../delivery-preferences/CheckoutCheckbox';
import { CheckoutTextEditor } from '../delivery-preferences/CheckoutTextEditor';
import { DeliveryPartnerArtwork } from '../delivery-preferences/DeliveryPartnerArtwork';
const OPTIONS=[{amount:10,emoji:'😊'},{amount:15,emoji:'😃'},{amount:20,emoji:'😍'}];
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
  <LinearGradient colors={['#FFF3E0', '#FFFAF2']} style={styles.heading}>
   <View style={styles.copy}><Text accessibilityRole="header" style={styles.title}>{translateCopy('A thank-you for your rider')}</Text>
    <Text style={styles.subtitle}>{translateCopy('Tips are optional. Your delivery partner receives 100% of the amount.')}</Text></View>
   <DeliveryPartnerArtwork/>
  </LinearGradient>
  <View style={styles.body}>
  <View style={styles.options}>
   {OPTIONS.map(({amount,emoji})=><Pressable key={amount} accessibilityRole="button" accessibilityState={{selected:tip===amount}}
    accessibilityLabel={translateUI('cart.tipAmount',{value1:amount},'Tip ₹{value1}')} onPress={()=>{setTip(tip===amount?0:amount);setError('');}}
    style={[styles.option,tip===amount&&styles.selected]}><Text style={styles.emoji}>{emoji}</Text><Text style={[styles.amount,tip===amount&&styles.selectedText]}>₹{amount}</Text></Pressable>)}
   <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Other tip amount')} accessibilityState={{selected:custom}}
    onPress={()=>{setDraft(custom?String(tip):'');setError('');setEditing(true);}} style={[styles.option,custom&&styles.selected]}>
    <Text style={styles.emoji}>😎</Text><Text style={[styles.amount,custom&&styles.selectedText]}>{custom?`₹${tip}`:translateCopy('Other')}</Text>
   </Pressable>
  </View>
  {!!customerId&&<CheckoutCheckbox checked={!!tip&&saved===tip} disabled={saving} label="Save this option for future orders" onPress={()=>void saveSuggestion()}/>}
  {!!saved&&<Pressable accessibilityRole="button" onPress={()=>setTip(tip===saved?0:saved)}><Text style={styles.hint}>{translateUI('cart.savedTip',{value1:saved},'Saved tip ₹{value1} · tap to apply or remove. Never added automatically.')}</Text></Pressable>}
  {!!error&&!editing&&<Text style={styles.error}>{translateCopy(error)}</Text>}
  <CheckoutTextEditor visible={editing} title="Enter tip amount (₹)" value={draft} onChange={setDraft} onClose={()=>{setEditing(false);setError('');}} onSave={applyCustom} numeric error={error}/>
  </View>
 </View>;
}
const styles=StyleSheet.create({
 card:{...cartStyles.card,padding:0,overflow:'hidden'},heading:{flexDirection:'row',alignItems:'center',gap:8,padding:16},body:{padding:16,paddingTop:14,gap:10},copy:{flex:1},
 title:cartStyles.title,subtitle:{fontFamily:APP_FONT.regular,fontSize:13,lineHeight:18,color:'#70737A',marginTop:5},
 options:{flexDirection:'row',gap:7},option:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4,minHeight:44,borderWidth:1,borderColor:'#ECEDF2',borderRadius:12,backgroundColor:'#FFFFFF'},
 emoji:{fontSize:17},amount:{fontFamily:APP_FONT.semibold,fontSize:13,color:'#50545E'},selected:{borderColor:actionColors.fill,backgroundColor:actionColors.soft},selectedText:{color:actionColors.fill},
 hint:{fontFamily:APP_FONT.regular,fontSize:11,lineHeight:16,color:'#70737A'},error:{fontSize:12,color:'#B42318'},
});
