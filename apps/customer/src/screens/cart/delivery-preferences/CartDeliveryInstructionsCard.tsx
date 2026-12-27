import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { ArrowRight01Icon, Edit02Icon, NotificationOff01Icon, UserCircleIcon } from '@hugeicons/core-free-icons';
import { useQueryClient } from '@tanstack/react-query';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { AppIcon } from '../../../components/AppIcon';
import { updateAddress, type ApiAddress } from '../../../api/addresses';
import { useAuthStore } from '../../../store/useAuthStore';
import { composeDeliveryInstructions, parseDeliveryInstructions, toggleDeliveryInstruction } from '../../address/deliveryInstructions';
import { APP_FONT } from '../../../theme/fonts';
import { actionColors } from '../../../theme/tokens';
import { CheckoutCheckbox } from './CheckoutCheckbox';
import { CheckoutTextEditor } from './CheckoutTextEditor';
import { cartStyles } from '../cartStyles';

export function CartDeliveryInstructionsCard({address,onChangeRecipient,onPendingChange}:{address:ApiAddress;onChangeRecipient:()=>void;onPendingChange:(pending:boolean)=>void}){
 const initial=address.delivery_instructions??'';
 const [instructions,setInstructions]=useState(initial),[saved,setSaved]=useState(initial);
 const [editing,setEditing]=useState(false),[draft,setDraft]=useState(''),[error,setError]=useState(''),[saving,setSaving]=useState(false);
 const lock=useRef(false),client=useQueryClient();
 const customerId=useAuthStore(state=>state.customerId);
 const parsed=parseDeliveryInstructions(instructions),dirty=instructions!==saved;
 useEffect(()=>{onPendingChange(dirty||saving);},[dirty,saving,onPendingChange]);
 useEffect(()=>()=>onPendingChange(false),[onPendingChange]);
 async function save(value:string){
  if(lock.current||!customerId)return;
  if(address.latitude==null||address.longitude==null){setError('Complete your delivery address before saving instructions.');return;}
  lock.current=true;setSaving(true);setError('');
  try{
   const result=await updateAddress(address.id,{
    label:address.label,line1:address.line1,landmark:address.landmark??undefined,
    recipient_name:address.recipient_name,recipient_phone:address.recipient_phone??undefined,
    latitude:address.latitude,longitude:address.longitude,map_address:address.map_address??undefined,
    delivery_instructions:value,
   });
   client.setQueryData<ApiAddress[]>(['addresses',customerId],rows=>rows?.map(row=>row.id===result.id?result:row));
   setInstructions(result.delivery_instructions??'');setSaved(result.delivery_instructions??'');
  }catch{setError('Could not save delivery instructions. Please try again.');}
  finally{lock.current=false;setSaving(false);}
 }
 function applyCustom(){
  const next=composeDeliveryInstructions(draft,parsed.selected);
  if(next.length>300){setError('Keep all delivery instructions within 300 characters.');return;}
  setInstructions(next);setEditing(false);setError('');
 }
 const noBell=parsed.selected.includes('no_bell');
 return <View style={styles.card}>
  <Text accessibilityRole="header" style={styles.title}>{translateCopy('Delivery instructions')}</Text>
  <View style={styles.options}>
   <Pressable accessibilityRole="checkbox" accessibilityLabel={translateCopy('Do not ring the bell')} accessibilityState={{checked:noBell,disabled:saving}} disabled={saving}
    onPress={()=>{const next=composeDeliveryInstructions(parsed.custom,toggleDeliveryInstruction(parsed.selected,'no_bell'));if(next.length<=300)setInstructions(next);else setError('Keep all delivery instructions within 300 characters.');}}
    style={[styles.option,noBell&&styles.selected]}>
    <AppIcon icon={NotificationOff01Icon} size={17} color={noBell?actionColors.fill:'#252A34'}/><Text style={styles.optionText}>{translateCopy('Do not ring the bell')}</Text>
   </Pressable>
   <Pressable accessibilityRole="button" disabled={saving} accessibilityLabel={translateCopy('Add special request')}
    onPress={()=>{setDraft(parsed.custom);setEditing(true);setError('');}} style={[styles.option,!!parsed.custom&&styles.selected]}>
    <AppIcon icon={Edit02Icon} size={18} color="#252A34"/><Text style={styles.optionText}>{translateCopy(parsed.custom?'Edit special request':'Add special request')}</Text>
   </Pressable>
  </View>
  {!!parsed.custom&&<Text style={styles.request}>{parsed.custom}</Text>}
  <CheckoutCheckbox label="Save delivery instructions for this address" checked={!!saved&&!dirty} disabled={saving || (!dirty && !saved)}
   onPress={()=>void save(dirty?instructions:saved?'':instructions)}/>
  {dirty&&<View style={styles.draftRow}><Text style={styles.hint}>{translateCopy('Save your changes before checkout.')}</Text>
   <Pressable accessibilityRole="button" onPress={()=>{setInstructions(saved);setError('');}} disabled={saving}><Text style={styles.link}>{translateCopy('Discard')}</Text></Pressable></View>}
  {saving&&<ActivityIndicator color={actionColors.fill} size="small"/>}
  {!!error&&!editing&&<Text style={styles.error}>{translateCopy(error)}</Text>}
  <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Change delivery recipient')} accessibilityState={{disabled:saving||dirty}}
   onPress={onChangeRecipient} disabled={saving||dirty} style={styles.receiver}>
   <AppIcon icon={UserCircleIcon} size={20} color="#2B303A"/>
   <View style={styles.recipient}><Text style={styles.receiverLabel}>{translateCopy('Who is receiving your order?')}</Text>
    <Text style={styles.phone}>{address.recipient_name}{address.recipient_phone?` (${address.recipient_phone})`:''}</Text></View>
   <AppIcon icon={ArrowRight01Icon} size={20} color={actionColors.fill}/>
  </Pressable>
  <CheckoutTextEditor visible={editing} title="Add special request" value={draft} onChange={setDraft} onClose={()=>{setEditing(false);setError('');}} onSave={applyCustom} error={error}/>
 </View>;
}
const styles=StyleSheet.create({
 card:{...cartStyles.card,gap:12},title:cartStyles.title,
 options:{flexDirection:'row',gap:8},option:{flex:1,minWidth:0,alignItems:'flex-start',gap:8,padding:12,minHeight:80,borderRadius:14,borderWidth:1,borderColor:'#ECEDF2',backgroundColor:'#FFFFFF'},
 selected:{backgroundColor:actionColors.soft,borderColor:actionColors.fill},optionText:{flexShrink:1,fontFamily:APP_FONT.semibold,fontSize:13,color:'#252A34'},
 request:{fontFamily:APP_FONT.regular,fontSize:13,lineHeight:19,color:'#626774'},receiver:{flexDirection:'row',alignItems:'center',gap:12,borderTopWidth:1,borderColor:'#ECEDF2',paddingTop:12,minHeight:56},
 recipient:{flex:1,minWidth:0},receiverLabel:{fontFamily:APP_FONT.medium,fontSize:14.5,lineHeight:20,color:'#2B303A'},phone:{fontFamily:APP_FONT.regular,fontSize:14,lineHeight:20,color:'#2B303A'},
 link:cartStyles.link,hint:{flex:1,fontSize:12,lineHeight:17,color:'#626774'},draftRow:{flexDirection:'row',alignItems:'center',gap:10},error:{fontSize:12,lineHeight:18,color:'#B42318'},
});
