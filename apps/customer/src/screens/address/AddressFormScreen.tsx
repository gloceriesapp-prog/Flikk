import { savedSendContact, sendSelectionCurrent } from '../../features/send-route/addressSelection';
import { useSendRouteStore } from '../../features/send-route/store';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LocalizedText as Text } from '../../features/language/LocalizedText';
import { translateCopy } from '../../features/language/translate';
import { createAddress, updateAddress, type ApiAddress } from '../../api/addresses';
import { fetchAccountInfo } from '../../api/auth';
import { ApiError } from '../../api/client';
import { useAuthStore } from '../../store/useAuthStore';
import { useLocationStore } from '../../store/useLocationStore';
import { locationFromAddress } from '../../features/delivery-address/mapAddress';
import type { AppStackParamList } from '../../navigation/types';
import { APP_FONT } from '../../theme/fonts';
import { darkCard } from '../../theme/tokens';
import { addressDetailsReady } from './addressDetailsValidation';
import { composeDeliveryInstructions, parseDeliveryInstructions } from './deliveryInstructions';
import { DeliveryPinArtwork } from '../location/components/LiveLocationPin';
import { AddressDetailsField } from './details/AddressDetailsField';
import { AddressDetailsTypes } from './details/AddressDetailsTypes';
import { AddressDetailsSheet } from './details/AddressDetailsSheet';
import { addressDetailsInitial, addressFlowReturnCount, floorText, indianPhoneDigits, savedAddressLabel } from './details/addressDetailsModel';

type Props=NativeStackScreenProps<AppStackParamList,'AddressForm'>;
export function AddressFormScreen({route,navigation}:Props){
 const {latitude,longitude,addressLabel,city,address:editing,sendSelection}=route.params;
 const customerId=useAuthStore(state=>state.customerId);
 const queryClient=useQueryClient();
 const area=addressLabel?.trim()||editing?.map_address?.trim()||'';
 const [initial]=useState(()=>addressDetailsInitial(editing,area));
 const [floor,setFloor]=useState(initial.floor),[other,setOther]=useState(initial.other);
 const [landmark,setLandmark]=useState(editing?.landmark??'');
 // Not asked here any more; what a saved address already has is kept.
 const directions=parseDeliveryInstructions(editing?.delivery_instructions).custom;
 const [label,setLabel]=useState(initial.label),[nickname,setNickname]=useState(initial.nickname);
 const [name,setName]=useState(initial.name),[phone,setPhone]=useState(initial.phone);
 const [saving,setSaving]=useState(false),[error,setError]=useState('');
 const touched=useRef({name:false,phone:false}),savingRef=useRef(false),created=useRef<ApiAddress|null>(null);
 useEffect(()=>{
  if(editing||!customerId)return;
  let active=true;
  fetchAccountInfo().then(account=>{
   if(!active||useAuthStore.getState().customerId!==customerId||(sendSelection&&!sendSelectionCurrent(sendSelection,useAuthStore.getState().sessionEpoch)))return;
   if(!touched.current.name&&account.name)setName(account.name.trim());
   if(!touched.current.phone)setPhone(indianPhoneDigits(account.phone??''));
  }).catch(()=>{});
  return()=>{active=false;};
 },[editing,customerId,sendSelection]);
 // Google's map codes ("6PJX+54W") mean nothing to a customer. Hidden here only; the saved address keeps them.
 const shownArea=area.replace(/\b[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}\b[\s,]*/g,'');
 const house=[floorText(floor),other.trim()].filter(Boolean).join(', ');
 const line1=[house,area].filter(Boolean).join(', ');
 const recipientName=name.trim();
 const instructions=composeDeliveryInstructions(directions,parseDeliveryInstructions(editing?.delivery_instructions).selected);
 const addressLabelToSave=savedAddressLabel(label,nickname);
 const validPin=Number.isFinite(latitude)&&Number.isFinite(longitude)&&Math.abs(latitude)<=90&&Math.abs(longitude)<=180;
 const canSave=(!!customerId||!!sendSelection)&&validPin&&addressDetailsReady({building:house,street:area,landmark,instructions,recipientName,recipientPhone:`+91${phone}`,label:addressLabelToSave});
 async function save(){
  if(!canSave||savingRef.current||useAuthStore.getState().customerId!==customerId)return;
  if(sendSelection&&!sendSelectionCurrent(sendSelection,useAuthStore.getState().sessionEpoch)){setError('This location selection has expired. Go back and choose the location again.');return;}
  savingRef.current=true;setSaving(true);setError('');
  try{
   const fields={label:addressLabelToSave,line1,landmark:landmark.trim(),recipient_name:recipientName,recipient_phone:`+91${phone}`,delivery_instructions:instructions,latitude,longitude,map_address:area};
   if(sendSelection&&!customerId){
    const accepted=useSendRouteStore.getState().confirm(sendSelection,{latitude,longitude,addressLabel:line1,city,mapAddress:area},useAuthStore.getState().sessionEpoch,{name:recipientName,phone},instructions);
    if(accepted)navigation.popTo(sendSelection.returnTo??'Home');
    return;
   }
   const saved=editing?await updateAddress(editing.id,fields):created.current?await updateAddress(created.current.id,fields):await createAddress({...fields,make_default:!sendSelection});
   if(useAuthStore.getState().customerId!==customerId)return;
   if(sendSelection&&!sendSelectionCurrent(sendSelection,useAuthStore.getState().sessionEpoch))return;
   if(!editing)created.current=saved;
   queryClient.setQueryData<ApiAddress[]>(['addresses',customerId],rows=>{
    const next=(rows??[]).filter(row=>row.id!==saved.id).map(row=>saved.is_default?{...row,is_default:false}:row);
    return [...next,saved];
   });
   if(sendSelection){
    const accepted=useSendRouteStore.getState().confirm(sendSelection,{latitude:saved.latitude??latitude,longitude:saved.longitude??longitude,addressLabel:saved.line1,city,mapAddress:saved.map_address||area,addressId:saved.id},useAuthStore.getState().sessionEpoch,savedSendContact(saved)??{name:recipientName,phone},saved.delivery_instructions??'');
    if(accepted){void queryClient.invalidateQueries({queryKey:['addresses',customerId]});navigation.popTo(sendSelection.returnTo??'Home');}
    return;
   }
   if(!editing||editing.is_default){
    const pin=await locationFromAddress(saved);
    if(pin)await useLocationStore.getState().setLocation(pin);
   }
   await queryClient.invalidateQueries({queryKey:['addresses',customerId]});
   if(useAuthStore.getState().customerId!==customerId)return;
   navigation.pop(addressFlowReturnCount(navigation.getState().routes.map(item=>item.name)));
  }catch(err){setError(err instanceof ApiError?err.message:'Could not save this address. Please try again.');}
  finally{savingRef.current=false;setSaving(false);}
 }
 function editPin(){
  navigation.navigate('LocationSearch',{latitude,longitude,addressLabel:area,city,...(sendSelection?{sendSelection}:{intent:'address-book' as const}),returnToAddressForm:true,editingAddress:editing});
 }
 return <AddressDetailsSheet saveLabel={sendSelection?'Use address':undefined} canSave={canSave} saving={saving} onSave={()=>void save()} onBack={()=>navigation.goBack()}>
  <View style={styles.location}>
   <View style={styles.pin}><DeliveryPinArtwork size={28}/></View>
   <View style={styles.place}><Text style={styles.placeTitle} numberOfLines={1}>{city||shownArea.split(',')[0]||translateCopy('Selected location')}</Text><Text style={styles.placeAddress} numberOfLines={2}>{shownArea}</Text></View>
   <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Edit map location')} disabled={saving} onPress={editPin} style={styles.edit}><Text style={styles.editText}>{translateCopy('Edit')}</Text></Pressable>
  </View>
  <View style={styles.group}>
   <AddressDetailsTypes value={label} onChange={value=>{if(value!==label){setNickname('');setLabel(value);}}} disabled={saving}/>
   <AddressDetailsField label="Floor number (Optional)" value={floor} onChange={setFloor} maxLength={40} disabled={saving}/>
   <AddressDetailsField label="Other details (Optional)" value={other} onChange={setOther} maxLength={100} disabled={saving}/>
   <AddressDetailsField label="Landmark" required value={landmark} onChange={setLandmark} maxLength={200} disabled={saving}/>
  </View>
  <View style={styles.group}>
   <Text accessibilityRole="header" style={styles.receiverTitle}>{translateCopy(sendSelection?'Contact details for this address':'Receiver details for this address')}</Text>
   <AddressDetailsField label="Receiver name" required value={name} onChange={value=>{touched.current.name=true;setName(value);}} maxLength={100} disabled={saving}/>
   <AddressDetailsField label="Phone number" required value={phone} onChange={value=>{touched.current.phone=true;setPhone(indianPhoneDigits(value));}} phone disabled={saving}/>
  </View>
  {!!error&&<Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
 </AddressDetailsSheet>;
}
const styles=StyleSheet.create({
 location:{flexDirection:'row',alignItems:'center',gap:12,padding:14,borderRadius:22,backgroundColor:darkCard.card,minHeight:82},
 pin:{width:44,height:44,borderRadius:14,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},
 place:{flex:1,minWidth:0},placeTitle:{fontFamily:APP_FONT.bold,fontSize:17,lineHeight:23,color:darkCard.text},placeAddress:{fontFamily:APP_FONT.medium,fontSize:13,lineHeight:19,color:darkCard.label,marginTop:2},
 edit:{minWidth:56,minHeight:44,paddingHorizontal:10,backgroundColor:darkCard.field,borderWidth:1,borderColor:darkCard.border,borderRadius:14,alignItems:'center',justifyContent:'center'},editText:{fontFamily:APP_FONT.semibold,fontSize:14,color:darkCard.text},
 group:{backgroundColor:darkCard.card,borderRadius:22,padding:14,gap:12},receiverTitle:{fontFamily:APP_FONT.bold,fontSize:17,lineHeight:23,color:darkCard.text},error:{fontFamily:APP_FONT.medium,fontSize:13,lineHeight:19,color:'#B42318'},
});
