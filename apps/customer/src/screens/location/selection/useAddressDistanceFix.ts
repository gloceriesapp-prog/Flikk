import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useLiveLocation } from '../../../location/useLiveLocation';

export function useAddressDistanceFix(){
 const focused=useIsFocused();
 const [foreground,setForeground]=useState(AppState.currentState==='active');
 useEffect(()=>{
  const listener=AppState.addEventListener('change',state=>setForeground(state==='active'));
  return()=>listener.remove();
 },[]);
 return useLiveLocation(focused&&foreground).fix;
}
