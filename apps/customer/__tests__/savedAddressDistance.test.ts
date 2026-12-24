import { savedAddressDistance } from '../src/screens/location/selection/savedAddressDistance';
jest.mock('../src/location/geocoding',()=>({distanceKm:(a:{latitude:number},b:{latitude:number})=>Math.abs(a.latitude-b.latitude)*111.2}));
const now=1_000_000;
const fix={latitude:13.2,longitude:74.7,accuracy:10,timestamp:now};
it('hides distances for nearby addresses and measurement uncertainty',()=>{
 expect(savedAddressDistance({latitude:13.2,longitude:74.7},fix,now)).toBeUndefined();
 expect(savedAddressDistance({latitude:13.205,longitude:74.7},fix,now)).toBeUndefined();
 expect(savedAddressDistance({latitude:13.209,longitude:74.7},{...fix,accuracy:50},now)).toBeUndefined();
});
it('uses actual device-to-address distance and caps only genuinely long distances',()=>{
 expect(savedAddressDistance({latitude:13.22,longitude:74.7},fix,now)).toBe('2.2 km');
 expect(savedAddressDistance({latitude:26,longitude:74.7},fix,now)).toBe('999+ km');
});
it('does not show badges without a reliable current device position',()=>{
 const address={latitude:13.3,longitude:74.7};
 expect(savedAddressDistance(address,null,now)).toBeUndefined();
 expect(savedAddressDistance(address,{...fix,timestamp:now-16000},now)).toBeUndefined();
 expect(savedAddressDistance(address,{...fix,accuracy:200},now)).toBeUndefined();
 expect(savedAddressDistance(address,{...fix,accuracy:null},now)).toBeUndefined();
 expect(savedAddressDistance({latitude:null,longitude:null},fix,now)).toBeUndefined();
 expect(savedAddressDistance({latitude:999,longitude:74.7},fix,now)).toBeUndefined();
});
