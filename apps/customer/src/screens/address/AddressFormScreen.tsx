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
import { addressDetailsReady } from './addressDetailsValidation';
import { composeDeliveryInstructions, parseDeliveryInstructions } from './deliveryInstructions';
import { DeliveryPinArtwork } from '../location/components/LiveLocationPin';
import { AddressDetailsField } from './details/AddressDetailsField';
import { AddressDetailsTypes } from './details/AddressDetailsTypes';
import { AddressDetailsSheet } from './details/AddressDetailsSheet';
import { addressDetailsInitial, addressFlowReturnCount, indianPhoneDigits, savedAddressLabel } from './details/addressDetailsModel';

type Props=NativeStackScreenProps<AppStackParamList,'AddressForm'>;
export function AddressFormScreen({route,navigation}:Props){
 const {latitude,longitude,addressLabel,city,address:editing,sendSelection}=route.params;
 const customerId=useAuthStore(state=>state.customerId);
 const queryClient=useQueryClient();
 const area=addressLabel?.trim()||editing?.map_address?.trim()||'';
 const [initial]=useState(()=>addressDetailsInitial(editing,area));
 const [apartment,setApartment]=useState(initial.apartment),[building,setBuilding]=useState(initial.building);
 const [landmark,setLandmark]=useState(editing?.landmark??'');
 const [directions,setDirections]=useState(()=>parseDeliveryInstructions(editing?.delivery_instructions).custom);
 const [label,setLabel]=useState(initial.label),[nickname,setNickname]=useState(initial.nickname);
 const [firstName,setFirstName]=useState(initial.firstName),[lastName,setLastName]=useState(initial.lastName),[phone,setPhone]=useState(initial.phone);
 const [saving,setSaving]=useState(false),[error,setError]=useState('');
 const touched=useRef({name:false,phone:false}),savingRef=useRef(false),created=useRef<ApiAddress|null>(null);
 useEffect(()=>{
  if(editing||!customerId)return;
  let active=true;
  fetchAccountInfo().then(account=>{
   if(!active||useAuthStore.getState().customerId!==customerId||(sendSelection&&!sendSelectionCurrent(sendSelection,useAuthStore.getState().sessionEpoch)))return;
   if(!touched.current.name&&account.name){const [first,...rest]=account.name.trim().split(/\s+/);setFirstName(first);setLastName(rest.join(' '));}
   if(!touched.current.phone)setPhone(indianPhoneDigits(account.phone??''));
  }).catch(()=>{});
  return()=>{active=false;};
 },[editing,customerId,sendSelection]);
 const house=[apartment.trim(),building.trim()].filter(Boolean).join(', ');
 const line1=[house,area].filter(Boolean).join(', ');
 const recipientName=[firstName.trim(),lastName.trim()].filter(Boolean).join(' ');
 const instructions=composeDeliveryInstructions(directions,parseDeliveryInstructions(editing?.delivery_instructions).selected);
 const addressLabelToSave=savedAddressLabel(label,nickname);
 const validPin=Number.isFinite(latitude)&&Number.isFinite(longitude)&&Math.abs(latitude)<=90&&Math.abs(longitude)<=180;
 const canSave=(!!customerId||!!sendSelection)&&validPin&&!!firstName.trim()&&addressDetailsReady({building:house,street:area,landmark,instructions,recipientName,recipientPhone:`+91${phone}`,label:addressLabelToSave});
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
   <DeliveryPinArtwork size={38}/>
   <View style={styles.place}><Text style={styles.placeTitle} numberOfLines={1}>{city||area.split(',')[0]||translateCopy('Selected location')}</Text><Text style={styles.placeAddress} numberOfLines={2}>{area}</Text></View>
   <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Edit map location')} disabled={saving} onPress={editPin} style={styles.edit}><Text style={styles.editText}>{translateCopy('Edit')}</Text></Pressable>
  </View>
  <View style={styles.group}>
   <AddressDetailsTypes value={label} onChange={setLabel} disabled={saving}/>
   <AddressDetailsField label="Apt. & Floor No. / Villa No." value={apartment} onChange={setApartment} disabled={saving}/>
   <AddressDetailsField label="Building / Cluster name" value={building} onChange={setBuilding} disabled={saving}/>
   <AddressDetailsField label="Street name / Landmark (Optional)" value={landmark} onChange={setLandmark} maxLength={200} disabled={saving}/>
   <AddressDetailsField label="Directions to reach (Optional)" value={directions} onChange={setDirections} maxLength={300} disabled={saving}/>
   <AddressDetailsField label="Address nickname (Optional)" value={nickname} onChange={setNickname} maxLength={40} disabled={saving}/>
  </View>
  <View style={styles.group}>
   <Text accessibilityRole="header" style={styles.receiverTitle}>{translateCopy(sendSelection?'Contact details for this address':'Receiver details for this address')}</Text>
   <View style={styles.names}>
    <AddressDetailsField label="First name" value={firstName} onChange={value=>{touched.current.name=true;setFirstName(value);}} maxLength={100} disabled={saving}/>
    <AddressDetailsField label="Last name (Optional)" value={lastName} onChange={value=>{touched.current.name=true;setLastName(value);}} maxLength={100} disabled={saving}/>
   </View>
   <AddressDetailsField label="Phone number" value={phone} onChange={value=>{touched.current.phone=true;setPhone(indianPhoneDigits(value));}} phone disabled={saving}/>
  </View>
  {!!error&&<Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
 </AddressDetailsSheet>;
}
const styles=StyleSheet.create({
 location:{flexDirection:'row',alignItems:'center',gap:10,padding:12,borderRadius:22,backgroundColor:'#FFFFFF',minHeight:78},place:{flex:1,minWidth:0},placeTitle:{fontFamily:APP_FONT.semibold,fontSize:15,lineHeight:21,color:'#171C2E'},placeAddress:{fontFamily:APP_FONT.medium,fontSize:13,lineHeight:19,color:'#424C65',marginTop:4},
 edit:{minWidth:48,minHeight:44,backgroundColor:'#F8F8FB',borderRadius:12,alignItems:'center',justifyContent:'center'},editText:{fontFamily:APP_FONT.semibold,fontSize:14,color:'#141923'},
 group:{backgroundColor:'#FFFFFF',borderRadius:22,padding:12,gap:10},receiverTitle:{fontFamily:APP_FONT.semibold,fontSize:15,lineHeight:21,color:'#242B3F',marginBottom:1},names:{flexDirection:'row',gap:9},error:{fontFamily:APP_FONT.regular,fontSize:13,lineHeight:19,color:'#B42318'},
});
