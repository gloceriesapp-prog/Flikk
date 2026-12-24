import { sendSelectionCurrent } from '../../features/send-route/addressSelection';
import { useSendRouteStore } from '../../features/send-route/store';
import { useEffect, useRef, useState } from 'react';
import Svg, { Path, Circle } from 'react-native-svg';
import { ActivityIndicator, Alert, Pressable, Share, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LocalizedText as Text } from '../../features/language/LocalizedText';
import { translateCopy } from '../../features/language/translate';
import { fetchAddresses, type ApiAddress } from '../../api/addresses';
import { useAuthStore } from '../../store/useAuthStore';
import { useLocationStore } from '../../store/useLocationStore';
import { useRecentSearchesStore } from '../../store/useRecentSearchesStore';
import { geocodeAddress, searchPlaces, requestLocationPermission } from '../../location/geocoding';
import { getDeviceLocationFix } from '../../location/deviceLocation';
import { matchSavedAddress } from '../../features/delivery-address/matchSavedAddress';
import { savedMapAddress } from '../../features/delivery-address/mapAddress';
import type { AppStackParamList } from '../../navigation/types';
import { LocationSearchField } from './components/LocationSearchField';
import { SavedDeliveryAddressCard } from '../cart/components/SavedDeliveryAddressCard';
import { LocationSelectionActions } from './selection/LocationSelectionActions';
import { LocationSelectionSheet } from './selection/LocationSelectionSheet';
import { savedAddressDistance } from './selection/savedAddressDistance';
import { useAddressDistanceFix } from './selection/useAddressDistanceFix';
import { addressShareMessage, ADDRESS_REQUEST_MESSAGE } from './selection/shareAddress';
import { IconlySearch } from '../../components/icons/iconly';
import { APP_FONT } from '../../theme/fonts';

type Props=NativeStackScreenProps<AppStackParamList,'SelectLocation'>;
export function SelectLocationScreen({navigation,route}:Props){
 const sendSelection=route?.params?.sendSelection;
 const sendAddress=useSendRouteStore(state=>sendSelection?state[sendSelection.field]:undefined);
 const sendContext=sendSelection?{sendSelection}:{};
 const currentSelection=()=>!sendSelection||sendSelectionCurrent(sendSelection,useAuthStore.getState().sessionEpoch);
 useEffect(()=>{
  if(!sendSelection)return;
  return navigation.addListener?.('beforeRemove',()=>useSendRouteStore.getState().cancel(sendSelection));
 },[navigation,sendSelection]);
 const customerId=useAuthStore(state=>state.customerId);
 const location=useLocationStore(state=>state.location);
 const recent=useRecentSearchesStore(state=>state.entries);
 const [query,setQuery]=useState(''),[suggestions,setSuggestions]=useState<string[]>([]),[searching,setSearching]=useState(false),[resolving,setResolving]=useState(false),[error,setError]=useState('');
 const [resolvedQuery,setResolvedQuery]=useState('');
 const [locating,setLocating]=useState(false);
 const locatingRef=useRef(false),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const liveFix=useAddressDistanceFix();
 const addresses=useQuery({queryKey:['addresses',customerId],queryFn:fetchAddresses,enabled:!!customerId});
 const selected=sendSelection?(sendAddress?(addresses.data?.find(address=>address.id===sendAddress.addressId)??matchSavedAddress(addresses.data??[],sendAddress)):null):location?matchSavedAddress(addresses.data??[],location):null;
 const searchingMode=query.trim().length>=3;
 useEffect(()=>{
  if(!searchingMode)return;
  let active=true;
  const timer=setTimeout(()=>{
   setSearching(true);setError('');
   searchPlaces(query.trim()).then(rows=>{if(active){setSuggestions(rows);setResolvedQuery(query.trim());}}).catch(()=>{if(active){setSuggestions([]);setResolvedQuery(query.trim());setError('Could not search locations. Please try again.');}}).finally(()=>{if(active)setSearching(false);});
  },350);
  return()=>{active=false;clearTimeout(timer);};
 },[query,searchingMode]);
 async function search(label=query.trim()){
  if(!label||resolving)return;
  setResolving(true);setError('');
  try{const coords=await geocodeAddress(label);if(!currentSelection())return;if(coords)navigation.navigate('LocationSearch',{...coords,addressLabel:label,...sendContext});else setError('No location found. Try a nearby landmark.');}
  catch{setError('Could not find this location. Please try again.');}finally{setResolving(false);}
 }
 async function handleCurrentLocation(){
  if(locatingRef.current||resolving)return;
  locatingRef.current=true;setLocating(true);setError('');
  const owner=useAuthStore.getState().sessionEpoch;
  const current=()=>mounted.current&&navigation.isFocused?.()!==false&&currentSelection()&&useAuthStore.getState().sessionEpoch===owner;
  try{
   const granted=await requestLocationPermission();
   if(!current())return;
   if(!granted){setError('Allow location access in Settings, or search for your address above.');return;}
   const coords=await getDeviceLocationFix({fresh:true});
   if(current())navigation.navigate('LocationSearch',{latitude:coords.latitude,longitude:coords.longitude,fromGps:true,...sendContext});
  }catch{if(current())setError('Could not find your current location. Try again or search for your address above.');}
  finally{locatingRef.current=false;if(mounted.current)setLocating(false);}
 }
 async function share(address?:ApiAddress){
  const source=address??selected;
  const fallback=sendSelection?sendAddress:location;
  const message=source?addressShareMessage(source):fallback?addressShareMessage({label:sendSelection?'Send location':'Delivery location',line1:fallback.addressLabel,map_address:null,latitude:fallback.latitude,longitude:fallback.longitude}):null;
  if(!message){Alert.alert('Choose an address','Choose a saved address or add a location before sharing.');return;}
  try{await Share.share({message});}catch{setError('Could not open address sharing. Please try again.');}
 }
 async function request(){try{await Share.share({message:ADDRESS_REQUEST_MESSAGE});}catch{setError('Could not open sharing. Please try again.');}}
 function select(address:ApiAddress){navigation.navigate('LocationSearch',{...(address.latitude!=null&&address.longitude!=null?{latitude:address.latitude,longitude:address.longitude}:{}),addressLabel:savedMapAddress(address)||undefined,...(sendSelection?sendContext:{intent:'address-book' as const}),selectedAddressId:address.id});}
 function edit(address:ApiAddress){
  if(address.latitude==null||address.longitude==null){select(address);return;}
  navigation.navigate('AddressForm',{latitude:address.latitude,longitude:address.longitude,addressLabel:savedMapAddress(address)||address.line1,city:'',address});
 }
 return <LocationSelectionSheet title={sendSelection?sendSelection.field==='pickup'?'Select pickup location':'Select drop-off location':undefined} notice={sendSelection?sendSelection.field==='pickup'?'Choose where the rider should pick up your item.':'Choose where the rider should drop off your item.':undefined} onClose={()=>navigation.goBack()} search={<>
  <LocationSearchField value={query} onChangeText={value=>{setQuery(value);setError('');}} onSubmit={()=>void search()} loading={searching||resolving} placeholder={translateCopy('Search for your building, area…')} large/>
  <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Use your current location')} accessibilityState={{disabled:locating||resolving,busy:locating}} disabled={locating||resolving} onPress={()=>void handleCurrentLocation()} style={styles.currentLocation}>
   {locating?<ActivityIndicator size="small" color="#F81947"/>:<Svg width={22} height={22} viewBox="0 0 24 24"><Circle cx={12} cy={12} r={7} stroke="#F81947" strokeWidth={1.8} fill="none"/><Circle cx={12} cy={12} r={2.5} fill="#F81947"/><Path d="M12 2v3m0 14v3M2 12h3m14 0h3" stroke="#F81947" strokeWidth={1.8} strokeLinecap="round"/></Svg>}
   <Text style={styles.currentLocationText}>{translateCopy(locating?'Finding your location…':'Use your current location')}</Text>
  </Pressable>
 </>}>
  {!!error&&<Text style={styles.error}>{translateCopy(error)}</Text>}
  {searchingMode?<View style={styles.results}>
   {searching||resolvedQuery!==query.trim()?<ActivityIndicator color="#F81947"/>:suggestions.length?suggestions.map(label=><Pressable accessibilityRole="button" accessibilityLabel={label} key={label} disabled={resolving} onPress={()=>void search(label)} style={styles.result}>
    <IconlySearch size={20} color="#737B91"/><Text style={styles.resultText}>{label}</Text></Pressable>):<Text style={styles.empty}>{translateCopy('No results found. Try another area or landmark.')}</Text>}
  </View>:<>
   <LocationSelectionActions onAdd={()=>navigation.navigate('LocationSearch',sendSelection?sendContext:customerId?{intent:'address-book'}:{fromGps:true})} onShare={()=>void share()} onRequest={()=>void request()}/>
   <Text style={styles.section}>{translateCopy('All saved addresses')}</Text>
   {!customerId?<Text style={styles.empty}>{translateCopy('Sign in at checkout to save addresses. You can change your delivery location above anytime.')}</Text>:addresses.isLoading?<ActivityIndicator color="#F81947"/>:addresses.isError?<Pressable accessibilityRole="button" onPress={()=>void addresses.refetch()}><Text style={styles.error}>{translateCopy('Could not load addresses. Tap to retry.')}</Text></Pressable>:addresses.data?.length?<View>
    {addresses.data.map(address=><SavedDeliveryAddressCard key={address.id} address={address} selected={address.id===selected?.id} busy={false} selecting={false} onSelect={()=>select(address)} onEdit={sendSelection?undefined:edit} onShare={()=>void share(address)}
     distance={savedAddressDistance(address,liveFix)}/>)}
   </View>:<Text style={styles.empty}>{translateCopy('No saved addresses yet. Add a new location above.')}</Text>}
   {recent.length>0&&<><Text style={styles.section}>{translateCopy('Recently searched')}</Text>{recent.slice(0,5).map(entry=><Pressable key={entry.label} accessibilityRole="button" onPress={()=>navigation.navigate('LocationSearch',{...entry,addressLabel:entry.label,...sendContext})} style={styles.result}><Text style={styles.resultText}>{entry.label}</Text></Pressable>)}</>}
  </>}
 </LocationSelectionSheet>;
}
const styles=StyleSheet.create({
 currentLocation:{width:'100%',alignSelf:'stretch',flexShrink:0,borderWidth:1,borderColor:'#FFFFFF',flexDirection:'row',alignItems:'center',gap:12,minHeight:56,borderRadius:20,backgroundColor:'#FFFFFF',marginTop:10,paddingHorizontal:16,paddingVertical:12},
 currentLocationText:{fontFamily:APP_FONT.semibold,fontSize:14,lineHeight:20,color:'#242B3F',flexShrink:1},
 section:{fontFamily:APP_FONT.medium,fontSize:12,lineHeight:17,color:'#969EB2',marginTop:2},error:{fontFamily:APP_FONT.regular,fontSize:13,lineHeight:19,color:'#B42318'},empty:{fontFamily:APP_FONT.regular,fontSize:14,lineHeight:21,color:'#737B91'},
 results:{backgroundColor:'#FFFFFF',borderRadius:18,padding:12,gap:10},result:{flexDirection:'row',alignItems:'center',gap:10,minHeight:48,padding:10,backgroundColor:'#FFFFFF',borderRadius:12},resultText:{flex:1,fontFamily:APP_FONT.medium,fontSize:15,lineHeight:21,color:'#242B3F'},
});
