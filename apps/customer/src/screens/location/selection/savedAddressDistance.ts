import { distanceKm } from '../../../location/geocoding';
import type { RawFix } from '../../../location/locationFilter';

// Do not present GPS noise or an old/saved delivery pin as a live distance.
// Nearby means within 1 km; distance is straight-line, not a road estimate.
export function reliableAddressDistanceKm(address:{latitude:number|null;longitude:number|null},fix:RawFix|null,now=Date.now()):number|undefined {
 if(!fix||!Number.isFinite(fix.timestamp)||now-fix.timestamp>15_000||now<fix.timestamp||fix.accuracy==null||fix.accuracy<=0||fix.accuracy>50)return;
 if(address.latitude==null||address.longitude==null||!Number.isFinite(address.latitude)||!Number.isFinite(address.longitude)||Math.abs(address.latitude)>90||Math.abs(address.longitude)>180)return;
 if(!Number.isFinite(fix.latitude)||!Number.isFinite(fix.longitude)||Math.abs(fix.latitude)>90||Math.abs(fix.longitude)>180)return;
 const km=distanceKm(fix,{latitude:address.latitude,longitude:address.longitude});
 if(!Number.isFinite(km)||km-fix.accuracy/1000<1)return;
 return km;
}
export function savedAddressDistance(address:{latitude:number|null;longitude:number|null},fix:RawFix|null,now=Date.now()):string|undefined {
 const km=reliableAddressDistanceKm(address,fix,now);
 if(km===undefined)return;
 return km>=999?'999+ km':`${km>=10?Math.round(km):Number(km.toFixed(1))} km`;
}
