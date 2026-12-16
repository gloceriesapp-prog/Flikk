import type { ApiAddress } from '../../../api/addresses';
import { buildingFromSavedAddress } from '../addressFormDetails';

export function addressDetailsInitial(address:ApiAddress|undefined,area:string){
 const building=buildingFromSavedAddress(address?.line1??'',area);
 const [apartment,...rest]=building.split(', ');
 const [firstName,...surname]=(address?.recipient_name??'').trim().split(/\s+/);
 const [prefix,...nickname]=(address?.label??'Home').split(' · ');
 const preset=['Home','Work','Other'].includes(prefix);
 return {apartment:apartment??'',building:rest.join(', '),firstName:firstName??'',lastName:surname.join(' '),
  phone:indianPhoneDigits(address?.recipient_phone??''),label:preset?prefix:'Other',nickname:preset?nickname.join(' · '):address?.label??''};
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
