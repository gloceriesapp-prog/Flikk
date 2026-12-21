import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../navigation/types';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '../../features/language/LocalizedText';
import { translateCopy } from '../../features/language/translate';
import { detailsError } from '../../features/send-route/details';
import { sendRouteReady, useSendRouteStore } from '../../features/send-route/store';
import { paymentMethodLabel } from '../../payments/paymentMethod';
import { AppImage } from '../../components/AppImage';
import { SendPickupStatus } from './components/SendPickupStatus';
import { SendTermsLink } from './components/SendTermsLink';
import { SendAddressSummary } from './components/SendAddressSummary';
import { SendScaffold, SendSection, ui } from './components/SendScaffold';

type Props=NativeStackScreenProps<AppStackParamList,'SendCheckout'>;
export function SendCheckoutScreen({navigation}:Props){
 const details=useSendRouteStore(state=>state.details),payment=useSendRouteStore(state=>state.payment);
 const update=useSendRouteStore(state=>state.updateDetails);
 const [tab,setTab]=useState<'pickup'|'drop'>('pickup'),[customTip,setCustomTip]=useState(false),[error,setError]=useState('');
 const noteKey=tab==='pickup'?'pickupNote':'dropNote';
 const choosePayment=()=>{
  const current=useSendRouteStore.getState();
  const issue=!sendRouteReady(current.pickup,current.drop)?'Check your pickup and drop-off locations.':detailsError(current.details);
  if(issue){setError(issue);return;}
  setError('');navigation.navigate('PaymentMethod',{source:'send',sendRevision:current.revision,selectedMethod:current.payment?.method??null});
 };
 return <SendScaffold title="Checkout" step="2 of 2 · The final details" action={payment?'Change payment method':'Choose payment method'} onBack={()=>navigation.goBack()} onContinue={choosePayment} error={error}>
  <SendAddressSummary/>
  <Pressable accessibilityRole="button" onPress={()=>navigation.popTo('SendDeliveryDetails')} style={{alignSelf:'flex-end',padding:4}}><Text style={[ui.label,{color:'#F81947'}]}>{translateCopy('Edit delivery details')}</Text></Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel="View Send offers" onPress={()=>Alert.alert(translateCopy('Delivery offers'),translateCopy('There are no active Send offers right now. Available offers will appear here.'))} style={[ui.card,ui.row]}>
   <View style={{backgroundColor:'#EFFAF1',padding:12,borderRadius:12}}><Text style={{color:'#4CA551',fontSize:22}}>✧</Text></View><View style={{flex:1,gap:3}}><Text style={ui.title}>{translateCopy('Delivery offers')}</Text><Text style={ui.text}>{translateCopy('View available offers')} ›</Text></View>
  </Pressable>
  <View style={ui.card}>
   <View style={[ui.row,{padding:4,backgroundColor:'#F7F7F9',borderRadius:18}]}>{(['pickup','drop'] as const).map(value=><Pressable accessibilityRole="tab" accessibilityState={{selected:tab===value}} key={value} onPress={()=>setTab(value)} style={[ui.chip,{flex:1,alignItems:'center',borderWidth:0},tab===value?{backgroundColor:'#1A1A1A'}:{backgroundColor:'transparent'}]}><Text style={[ui.label,tab===value&&{color:'#FFFFFF'}]}>{translateCopy(value==='pickup'?'Pickup instructions':'Drop instructions')}</Text></Pressable>)}</View>
   <TextInput accessibilityLabel={tab==='pickup'?'Pickup instructions':'Drop instructions'} placeholder={translateCopy('Gate, floor or handover instructions (optional)')} multiline maxLength={500} style={[ui.input,{minHeight:90,textAlignVertical:'top'}]} value={details[noteKey]} onChangeText={value=>update({[noteKey]:value})}/>
  </View>
  <SendSection title="Thank your delivery partner">
   <View style={ui.row}><Text style={[ui.text,{flex:1}]}>{translateCopy('A little kindness goes a long way. Add a tip if you’d like.')}</Text><AppImage source={require('../../../assets/illustrations/delivery-rating-rider.png')} style={{width:70,height:70}} contentFit="contain"/></View>
   <View style={[ui.row,{flexWrap:'wrap'}]}>{['2','4','6'].map(value=><Pressable key={value} accessibilityRole="button" accessibilityState={{selected:!customTip&&details.tip===value}} onPress={()=>{setCustomTip(false);update({tip:details.tip===value?'':value});}} style={[ui.chip,{flex:1,alignItems:'center',paddingHorizontal:8},!customTip&&details.tip===value&&ui.selected]}><Text style={ui.label}>{`₹${value}`}</Text></Pressable>)}
    <Pressable accessibilityRole="button" accessibilityState={{selected:customTip}} onPress={()=>setCustomTip(true)} style={[ui.chip,{flex:1.3,alignItems:'center',paddingHorizontal:8},customTip&&ui.selected]}><Text style={ui.label}>{translateCopy('Custom')}</Text></Pressable>
   </View>
   {customTip&&<TextInput accessibilityLabel="Custom tip in rupees" placeholder={translateCopy('Tip amount (₹)')} keyboardType="decimal-pad" maxLength={8} style={ui.input} value={details.tip} onChangeText={tip=>update({tip})}/>}
  </SendSection>
  <View style={ui.card}>
   <SendPickupStatus/>
   <View style={{borderBottomWidth:1,borderColor:'#DDDEE4',borderStyle:'dashed'}}/>
   <Text style={ui.title}>{translateCopy('Package details')}</Text>
   <View style={ui.spread}><Text style={ui.text}>{translateCopy('Package')}</Text><Text style={ui.text}>{translateCopy('Regular')}{details.itemType?` · ${translateCopy(details.itemType)}`:''}</Text></View>
   {!!details.description&&<Text style={ui.muted}>{details.description}</Text>}
   {details.buyForMe&&<><Text style={ui.text}>{translateCopy('Buy for me')} · ₹{details.budget} {translateCopy('budget')}</Text><Text style={ui.muted}>{details.shoppingList}</Text></>}
   <Pressable accessibilityRole="button" onPress={()=>Alert.alert(translateCopy('Prepare your parcel'),translateCopy('Seal it securely, keep liquids upright in a leak-proof container, and write the recipient’s name on the package.'))} style={[ui.chip,{backgroundColor:'#FFF9EB',borderColor:'#FFF0CA'}]}><Text style={ui.label}>{translateCopy('How to prepare your parcel')} →</Text></Pressable>
   <View style={{borderBottomWidth:1,borderColor:'#DDDEE4',borderStyle:'dashed'}}/>
   <View style={ui.spread}><Text style={ui.text}>{translateCopy('Delivery charge')}</Text><Text style={ui.muted}>{translateCopy('Awaiting quote')}</Text></View>
   {!!Number(details.tip)&&<View style={ui.spread}><Text style={ui.text}>{translateCopy('Optional tip')}</Text><Text style={ui.text}>₹{Number(details.tip).toFixed(2)}</Text></View>}
   <View style={ui.spread}><Text style={ui.title}>{translateCopy('Total payment')}</Text><Text style={ui.label}>{translateCopy('Not available yet')}</Text></View>
   <Text style={ui.muted}>{translateCopy('Final pricing, service availability and pickup timing will be confirmed before booking. No payment is taken here.')}</Text>
  </View>
  <View style={{gap:14,paddingHorizontal:4}}>
   <View style={{gap:4}}><Text style={ui.label}>{translateCopy('Cancellation information')}</Text><Text style={ui.muted}>{translateCopy('Double-check your addresses and package details before booking. Any applicable cancellation conditions will be shown with your quote.')}</Text></View>
   <View style={{gap:4}}><Text style={ui.label}>{translateCopy('Payment information')}</Text><Text style={ui.muted}>{translateCopy('Your payment method is saved only for this delivery draft. No charge is made until a booking is confirmed.')}</Text></View>
   <SendTermsLink/>
  </View>
  {payment&&<SendSection title="Payment preference"><Text style={ui.text}>{translateCopy(paymentMethodLabel(payment.method,[]))}</Text><Text style={ui.muted}>{translateCopy('Saved for this delivery draft. Your delivery has not been booked.')}</Text></SendSection>}
 </SendScaffold>;
}
