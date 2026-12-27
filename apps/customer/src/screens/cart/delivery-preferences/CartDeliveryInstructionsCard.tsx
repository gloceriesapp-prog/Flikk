import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ArrowRight01Icon, Call02Icon, Door01Icon, HandBag01Icon, Note01Icon, NotificationOff01Icon, UserCircleIcon } from '@hugeicons/core-free-icons';
import { useQueryClient } from '@tanstack/react-query';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { AppIcon } from '../../../components/AppIcon';
import { updateAddress, type ApiAddress } from '../../../api/addresses';
import { useAuthStore } from '../../../store/useAuthStore';
import { composeDeliveryInstructions, DELIVERY_INSTRUCTION_OPTIONS, parseDeliveryInstructions, toggleDeliveryInstruction, type DeliveryInstructionId } from '../../address/deliveryInstructions';
import { APP_FONT } from '../../../theme/fonts';
import { actionColors } from '../../../theme/tokens';
import { CheckoutCheckbox } from './CheckoutCheckbox';
import { CheckoutTextEditor } from './CheckoutTextEditor';
import { CART_COLORS, cartStyles } from '../cartStyles';
import { twoLines } from './twoLines';

const ICONS: Record<DeliveryInstructionId, typeof Call02Icon> = { door: Door01Icon, no_bell: NotificationOff01Icon, hand: HandBag01Icon, call: Call02Icon };
const TILES = (['door', 'no_bell', 'hand', 'call'] as const).map(id => DELIVERY_INSTRUCTION_OPTIONS.find(option => option.id === id)!);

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
 function toggle(id:DeliveryInstructionId){
  const next=composeDeliveryInstructions(parsed.custom,toggleDeliveryInstruction(parsed.selected,id));
  if(next.length>300){setError('Keep all delivery instructions within 300 characters.');return;}
  setInstructions(next);setError('');
 }
 return <View style={styles.card}>
  <Text accessibilityRole="header" style={styles.title}>{translateCopy('Delivery instructions')}</Text>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={styles.options}>
   {TILES.map(option=>{
    const checked=parsed.selected.includes(option.id);
    const title=translateCopy(option.label);
    const label=option.id==='no_bell'?translateCopy('Do not ring the bell'):title;
    return <Pressable key={option.id} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{checked,disabled:saving}} disabled={saving}
     onPress={()=>toggle(option.id)} style={[styles.option,checked&&styles.selected]}>
     <AppIcon icon={ICONS[option.id]} size={22} color={checked?actionColors.fill:CART_COLORS.body}/><Text numberOfLines={2} style={styles.optionText}>{twoLines(title)}</Text>
    </Pressable>;
   })}
  </ScrollView>
  <Pressable accessibilityRole="button" disabled={saving} accessibilityLabel={translateCopy('Add special request')}
   onPress={()=>{setDraft(parsed.custom);setEditing(true);setError('');}} style={styles.row}>
   <AppIcon icon={Note01Icon} size={20} color={CART_COLORS.body}/>
   <Text style={styles.rowTitle}>{translateCopy(parsed.custom?'Edit your note for the delivery rider':'Add a note for the delivery rider')}</Text>
   <AppIcon icon={ArrowRight01Icon} size={20} color={actionColors.fill}/>
  </Pressable>
  {!!parsed.custom&&<Text style={styles.request}>{parsed.custom}</Text>}
  {(dirty||!!saved)&&<CheckoutCheckbox label="Save delivery instructions for this address" checked={!!saved&&!dirty} disabled={saving}
   onPress={()=>void save(dirty?instructions:'')}/>}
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
 rail:{marginHorizontal:-16},options:{paddingHorizontal:16,gap:9},
 option:{minWidth:96,minHeight:77,padding:11,gap:8,borderRadius:14,borderWidth:1,borderColor:CART_COLORS.line},
 selected:{backgroundColor:actionColors.soft,borderColor:actionColors.fill},optionText:{fontFamily:APP_FONT.medium,fontSize:14,lineHeight:17,color:CART_COLORS.body},
 row:{flexDirection:'row',alignItems:'center',gap:12,minHeight:40},rowTitle:{flex:1,fontFamily:APP_FONT.medium,fontSize:14.5,lineHeight:20,color:CART_COLORS.body},
 request:{fontFamily:APP_FONT.regular,fontSize:13,lineHeight:19,color:CART_COLORS.muted,paddingLeft:32},
 receiver:{flexDirection:'row',alignItems:'center',gap:12,borderTopWidth:1,borderColor:CART_COLORS.line,marginHorizontal:-16,paddingHorizontal:16,paddingTop:14,minHeight:60},
 recipient:{flex:1,minWidth:0},receiverLabel:{fontFamily:APP_FONT.medium,fontSize:14.5,lineHeight:20,color:CART_COLORS.body},phone:{fontFamily:APP_FONT.regular,fontSize:14,lineHeight:20,color:CART_COLORS.body},
 link:cartStyles.link,hint:{flex:1,fontSize:12,lineHeight:17,color:CART_COLORS.muted},draftRow:{flexDirection:'row',alignItems:'center',gap:10},error:{fontSize:12,lineHeight:18,color:'#B42318'},
});
