import type { ApiAddress } from '../../../api/addresses';
// Address sharing is explicit and omits recipient names and phone numbers.
export function addressShareMessage(address:Pick<ApiAddress,'label'|'line1'|'map_address'|'latitude'|'longitude'>):string {
 const parts=[address.line1,address.map_address].filter((value,index,all)=>value&&all.indexOf(value)===index);
 const pin=address.latitude!=null&&address.longitude!=null?`https://www.google.com/maps/search/?api=1&query=${address.latitude},${address.longitude}`:null;
 return [address.label,parts.join(', '),pin].filter(Boolean).join('\n');
}
export const ADDRESS_REQUEST_MESSAGE='Please share your delivery address and a Google Maps location pin with me so I can arrange your Gloceries delivery.';
