import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Share, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LocalizedText as Text } from '../../features/language/LocalizedText';
import { translateCopy } from '../../features/language/translate';
import { fetchAddresses, type ApiAddress } from '../../api/addresses';
import { useAuthStore } from '../../store/useAuthStore';
import { useLocationStore } from '../../store/useLocationStore';
import { useRecentSearchesStore } from '../../store/useRecentSearchesStore';
import { distanceKm, formatDistance, geocodeAddress, getCurrentCoordinates, searchPlaces, type Coordinates } from '../../location/geocoding';
import { matchSavedAddress } from '../../features/delivery-address/matchSavedAddress';
import { savedMapAddress } from '../../features/delivery-address/mapAddress';
import type { AppStackParamList } from '../../navigation/types';
import { LocationSearchField } from './components/LocationSearchField';
import { SavedDeliveryAddressCard } from '../cart/components/SavedDeliveryAddressCard';
import { LocationSelectionActions } from './selection/LocationSelectionActions';
import { LocationSelectionSheet } from './selection/LocationSelectionSheet';
import { addressShareMessage, ADDRESS_REQUEST_MESSAGE } from './selection/shareAddress';
import { IconlySearch } from '../../components/icons/iconly';
import { IconlySend } from '../../components/icons/IconlySend';
import { APP_FONT } from '../../theme/fonts';

type Props=NativeStackScreenProps<AppStackParamList,'SelectLocation'>;
export function SelectLocationScreen({navigation}:Props){
 const customerId=useAuthStore(state=>state.customerId);
 const location=useLocationStore(state=>state.location);
 const recent=useRecentSearchesStore(state=>state.entries);
 const [query,setQuery]=useState(''),[suggestions,setSuggestions]=useState<string[]>([]),[searching,setSearching]=useState(false),[resolving,setResolving]=useState(false),[error,setError]=useState('');
 const [current,setCurrent]=useState<Coordinates|null>(null),[locating,setLocating]=useState(false);
 const addresses=useQuery({queryKey:['addresses',customerId],queryFn:fetchAddresses,enabled:!!customerId});
 const selected=location?matchSavedAddress(addresses.data??[],location):null;
 const searchingMode=query.trim().length>=3;
 useEffect(()=>{
  let active=true;
  getCurrentCoordinates().then(coords=>{if(active)setCurrent(coords);}).catch(()=>{});
  return()=>{active=false;};
 },[]);
 useEffect(()=>{
  if(!searchingMode)return;
  let active=true;
  const timer=setTimeout(()=>{
   setSearching(true);setError('');
   searchPlaces(query.trim()).then(rows=>{if(active)setSuggestions(rows);}).catch(()=>{if(active){setSuggestions([]);setError('Could not search locations. Please try again.');}}).finally(()=>{if(active)setSearching(false);});
  },350);
  return()=>{active=false;clearTimeout(timer);};
 },[query,searchingMode]);
 async function search(label=query.trim()){
  if(!label||resolving)return;
  setResolving(true);setError('');
  try{const coords=await geocodeAddress(label);if(coords)navigation.navigate('LocationSearch',{...coords,addressLabel:label});else setError('No location found. Try a nearby landmark.');}
  catch{setError('Could not find this location. Please try again.');}finally{setResolving(false);}
 }
 async function selectCurrentLocation(){
  if(locating)return;
  setLocating(true);
  try{const coords=await getCurrentCoordinates();navigation.navigate('LocationSearch',{...coords,fromGps:true});}
  catch{setError('Could not get your location. Search for your building or area.');}finally{setLocating(false);}
 }
 async function share(address?:ApiAddress){
  const source=address??selected;
  const message=source?addressShareMessage(source):location?addressShareMessage({label:'Delivery location',line1:location.addressLabel,map_address:null,latitude:location.latitude,longitude:location.longitude}):null;
  if(!message){Alert.alert('Choose an address','Choose a saved address or add a location before sharing.');return;}
  try{await Share.share({message});}catch{setError('Could not open address sharing. Please try again.');}
 }
 async function request(){try{await Share.share({message:ADDRESS_REQUEST_MESSAGE});}catch{setError('Could not open sharing. Please try again.');}}
 function select(address:ApiAddress){navigation.navigate('LocationSearch',{...(address.latitude!=null&&address.longitude!=null?{latitude:address.latitude,longitude:address.longitude}:{}),addressLabel:savedMapAddress(address)||undefined});}
 function edit(address:ApiAddress){
  if(address.latitude==null||address.longitude==null){select(address);return;}
  navigation.navigate('AddressForm',{latitude:address.latitude,longitude:address.longitude,addressLabel:savedMapAddress(address)||address.line1,city:'',address});
 }
 return <LocationSelectionSheet onClose={()=>navigation.goBack()} search={<LocationSearchField value={query} onChangeText={setQuery} onSubmit={()=>void search()} loading={searching||resolving} placeholder={translateCopy('Search for your building, area…')} large/>}>
  {!!error&&<Text style={styles.error}>{translateCopy(error)}</Text>}
  {searchingMode?<View style={styles.results}>
   {searching?<ActivityIndicator color="#F81947"/>:suggestions.length?suggestions.map(label=><Pressable accessibilityRole="button" accessibilityLabel={label} key={label} disabled={resolving} onPress={()=>void search(label)} style={styles.result}>
    <IconlySearch size={20} color="#737B91"/><Text style={styles.resultText}>{label}</Text></Pressable>):<Text style={styles.empty}>{translateCopy('No results found. Try another area or landmark.')}</Text>}
  </View>:<>
   <LocationSelectionActions onAdd={()=>navigation.navigate('LocationSearch',{...(location??{}),intent:'address-book'})} onShare={()=>void share()} onRequest={()=>void request()}/>
   <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Current location')} disabled={locating} onPress={()=>void selectCurrentLocation()} style={styles.current}>
    {locating?<ActivityIndicator size="small"/>:<IconlySend size={18}/>}<Text style={styles.currentText}>{translateCopy('Use current location')}</Text></Pressable>
   <Text style={styles.section}>{translateCopy('All saved addresses')}</Text>
   {addresses.isLoading?<ActivityIndicator color="#F81947"/>:addresses.isError?<Pressable accessibilityRole="button" onPress={()=>void addresses.refetch()}><Text style={styles.error}>{translateCopy('Could not load addresses. Tap to retry.')}</Text></Pressable>:addresses.data?.length?<View>
    {addresses.data.map(address=><SavedDeliveryAddressCard key={address.id} address={address} selected={address.id===selected?.id} busy={false} selecting={false} onSelect={()=>select(address)} onEdit={edit} onShare={()=>void share(address)}
     distance={current&&address.latitude!=null&&address.longitude!=null?formatDistance(distanceKm(current,{latitude:address.latitude,longitude:address.longitude})):undefined}/>)}
   </View>:<Text style={styles.empty}>{translateCopy('No saved addresses yet. Add your first delivery address above.')}</Text>}
   {recent.length>0&&<><Text style={styles.section}>{translateCopy('Recently searched')}</Text>{recent.slice(0,5).map(entry=><Pressable key={entry.label} accessibilityRole="button" onPress={()=>navigation.navigate('LocationSearch',{...entry,addressLabel:entry.label})} style={styles.result}><Text style={styles.resultText}>{entry.label}</Text></Pressable>)}</>}
  </>}
 </LocationSelectionSheet>;
}
const styles=StyleSheet.create({
 section:{fontFamily:APP_FONT.medium,fontSize:14,color:'#969EB2',marginTop:2},error:{fontFamily:APP_FONT.regular,fontSize:13,lineHeight:19,color:'#B42318'},empty:{fontFamily:APP_FONT.regular,fontSize:14,lineHeight:21,color:'#737B91'},
 results:{backgroundColor:'#FFFFFF',borderRadius:18,padding:12,gap:10},result:{flexDirection:'row',alignItems:'center',gap:10,minHeight:48,padding:10,backgroundColor:'#FFFFFF',borderRadius:12},resultText:{flex:1,fontFamily:APP_FONT.medium,fontSize:15,lineHeight:21,color:'#242B3F'},
 current:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44},currentText:{fontFamily:APP_FONT.semibold,fontSize:14,color:'#30394E'},
});
