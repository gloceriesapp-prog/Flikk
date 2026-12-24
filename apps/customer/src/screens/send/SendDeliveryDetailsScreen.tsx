import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '../../features/language/LocalizedText';
import { translateCopy } from '../../features/language/translate';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/useAuthStore';
import { sendRouteReady, useSendRouteStore, type SendEndpoint } from '../../features/send-route/store';
import { detailsError, type ItemType } from '../../features/send-route/details';
import { SendScaffold, SendSection, ui } from './components/SendScaffold';
import { SendAddressSummary } from './components/SendAddressSummary';
import { SendTermsLink } from './components/SendTermsLink';
import { SendAddressEditor } from './components/SendAddressEditor';
import { ParcelIllustration } from './components/ParcelIllustration';

type Props=NativeStackScreenProps<AppStackParamList,'SendDeliveryDetails'>;
const types:ItemType[]=['Fragile','Electronics','Documents','Clothes','Food','Keys','Gifts','Other'];
export function SendDeliveryDetailsScreen({navigation}:Props){
 const details=useSendRouteStore(state=>state.details);
 const pickup=useSendRouteStore(state=>state.pickup),drop=useSendRouteStore(state=>state.drop);
 const [error,setError]=useState('');
 const [editingAddress,setEditingAddress]=useState<SendEndpoint>();
 const [packageOpen,setPackageOpen]=useState(true);
 const update=useSendRouteStore(state=>state.updateDetails);
 const edit=(field:SendEndpoint)=>{
   const sendSelection=useSendRouteStore.getState().begin(field,useAuthStore.getState().sessionEpoch,'SendDeliveryDetails');
   navigation.navigate('SelectLocation',{sendSelection});
 };
 const review=()=>{
   if(!sendRouteReady(pickup,drop)){setError('Choose different pickup and drop-off locations.');return;}
   const issue=detailsError(details);if(issue){setError(issue);if(issue.includes('contact')||issue.includes('phone'))setEditingAddress(issue.startsWith('Pickup')||issue.includes('pickup')?'pickup':'drop');return;}
   setError('');navigation.navigate('SendCheckout');
 };
 return <>
 <SendScaffold title="Delivery details" step="1 of 2 · Make it ready to send" action="Review & checkout" onBack={()=>navigation.goBack()} onContinue={review} error={error}>
  <SendAddressSummary onEdit={setEditingAddress} onSwap={useSendRouteStore.getState().swap}/>
  <View style={ui.card}>
   <Pressable accessibilityRole="checkbox" accessibilityLabel="Buy for me" accessibilityState={{checked:details.buyForMe}} onPress={()=>update({buyForMe:!details.buyForMe})} style={ui.spread}>
    <View style={{flex:1,gap:4}}><View style={ui.row}><Text style={ui.title}>{translateCopy('Buy for me')}</Text><Text style={[ui.label,{color:'#F81947',backgroundColor:'#FFF0F4',paddingHorizontal:8,paddingVertical:3,borderRadius:10}]}>{translateCopy('New')}</Text></View><Text style={ui.text}>{translateCopy('List your items and set a shopping budget')}</Text></View>
    <View style={{width:23,height:23,borderWidth:2,borderColor:details.buyForMe?'#F81947':'#111111',borderRadius:6,backgroundColor:details.buyForMe?'#F81947':'#FFFFFF',alignItems:'center',justifyContent:'center'}}>{details.buyForMe&&<Text style={{color:'#FFFFFF'}}>✓</Text>}</View>
   </Pressable>
   {details.buyForMe&&<>
     <TextInput accessibilityLabel="Shopping list" placeholder={translateCopy('Items, quantities and shop details')} multiline maxLength={1000} value={details.shoppingList} onChangeText={shoppingList=>update({shoppingList})} style={[ui.input,{minHeight:90,textAlignVertical:'top'}]}/>
     <TextInput accessibilityLabel="Shopping budget in rupees" placeholder={translateCopy('Maximum shopping budget (₹)')} keyboardType="decimal-pad" maxLength={9} value={details.budget} onChangeText={budget=>update({budget})} style={ui.input}/>
     <Text style={ui.muted}>{translateCopy('Your budget is a spending limit, separate from delivery charges. Shopping availability will be confirmed before booking.')}</Text>
   </>}
  </View>
  <View style={ui.card}>
   <Pressable accessibilityRole="button" accessibilityLabel="Package details" accessibilityState={{expanded:packageOpen}} onPress={()=>setPackageOpen(value=>!value)} style={ui.spread}><Text style={ui.title}>{translateCopy('Package details')} *</Text><Text style={ui.title}>{packageOpen?'⌃':'⌄'}</Text></Pressable>
   {packageOpen&&<>
   <View style={ui.spread}><Text style={ui.text}>{translateCopy('Item size:')}</Text><View style={[ui.row,{backgroundColor:'#F7F7F9',padding:4,borderRadius:14,gap:0}]}><View style={[ui.chip,{borderWidth:0}]}><Text style={ui.text}>{translateCopy('Regular')}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Extra large unavailable" accessibilityState={{disabled:true}} disabled style={{padding:10}}><Text style={[ui.text,{color:'#999999'}]}>{translateCopy('Extra large')}</Text></Pressable></View></View>
   <ParcelIllustration/>
   <Text style={ui.muted}>{translateCopy('Larger parcels will be available after delivery limits are confirmed.')}</Text>
   <Text style={ui.label}>{translateCopy('Item type (optional)')}</Text>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:10}}>{types.map(type=><Pressable key={type} accessibilityRole="button" accessibilityState={{selected:details.itemType===type}} onPress={()=>update({itemType:details.itemType===type?undefined:type})} style={[ui.chip,details.itemType===type&&ui.selected]}><Text style={ui.label}>{translateCopy(type)}</Text></Pressable>)}</ScrollView>
   <TextInput accessibilityLabel="Package description" placeholder={translateCopy('A short description (optional)')} value={details.description} maxLength={300} onChangeText={description=>update({description})} style={ui.input}/>
  </>}
  </View>
  <SendSection title="Things to keep in mind">
   {['Avoid sending valuables or easily damaged items.','Keep your parcel compact and easy to carry.','Do not send alcohol or prohibited items.'].map((text,index)=><View key={text} style={ui.row}><Text style={ui.label}>{`0${index+1}`}</Text><Text style={[ui.text,{flex:1}]}>{translateCopy(text)}</Text></View>)}
   <SendTermsLink/>
  </SendSection>
 </SendScaffold>
 {editingAddress&&<SendAddressEditor key={editingAddress} field={editingAddress} onClose={()=>{setEditingAddress(undefined);setError('');}} onChangeLocation={()=>{const field=editingAddress;setEditingAddress(undefined);edit(field);}}/>}
 </>;
}
