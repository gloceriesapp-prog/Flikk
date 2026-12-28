import type { ApiAddress } from '../../../api/addresses';
import { buildingFromSavedAddress } from '../addressFormDetails';

export function addressDetailsInitial(address:ApiAddress|undefined,area:string){
 const [first='',...rest]=buildingFromSavedAddress(address?.line1??'',area).split(', ');
 // Only a part that says "floor" is the floor; a flat or building goes under Other details.
 const onFloor=/\bfloor\b/i.test(first);
 const [prefix,...nickname]=(address?.label??'Home').split(' · ');
 const preset=['Home','Work','Other'].includes(prefix);
 return {floor:onFloor?first.replace(/^floor\s+/i,''):'',other:(onFloor?rest:[first,...rest]).filter(Boolean).join(', '),
  name:(address?.recipient_name??'').trim(),
  phone:indianPhoneDigits(address?.recipient_phone??''),label:preset?prefix:'Other',nickname:preset?nickname.join(' · '):address?.label??''};
}
/** A bare "2" tells the rider nothing, so it is saved as "Floor 2". */
export function floorText(floor:string){
 const value=floor.trim();
 return !value||/\bfloor\b/i.test(value)?value:`Floor ${value}`;
}
export function indianPhoneDigits(phone:string){
 const digits=phone.replace(/\D/g,'');
 return (digits.length===12&&digits.startsWith('91')?digits.slice(2):digits).slice(0,10);
}
export function savedAddressLabel(label:string,nickname:string){
 const name=nickname.trim();
 return name?(label==='Other'?name:`${label} · ${name}`):label;
}
export function addressFlowReturnCount(names:readonly string[]):number {
 let index=names.length-1;
 while(index>0&&['AddressForm','LocationSearch','SelectLocation'].includes(names[index]))index--;
 return Math.max(1,names.length-1-index);
}
