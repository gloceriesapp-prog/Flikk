import { addressSheetUnderlayIndex, addressUnderlayOwnsHeader, locationFlowOwnsHomeTheme } from '../src/navigation/home/addressSheetUnderlay';
it('keeps the Home chrome behind the delivery location sheet',()=>{
 expect(addressSheetUnderlayIndex([{name:'Home'},{name:'SelectLocation'}],1)).toBe(0);
});
it('keeps the actual map or cart behind address details',()=>{
 expect(addressSheetUnderlayIndex([{name:'Home'},{name:'LocationSearch'},{name:'AddressForm'}],2)).toBe(1);
 expect(addressSheetUnderlayIndex([{name:'Cart'},{name:'AddressForm'}],1)).toBe(0);
});
it('skips stacked address sheets while preserving normal navigation',()=>{
 expect(addressSheetUnderlayIndex([{name:'Home'},{name:'SelectLocation'},{name:'AddressForm'}],2)).toBe(0);
 expect(addressSheetUnderlayIndex([{name:'Home'},{name:'Cart'}],1)).toBe(1);
});

it('retains the exact Home header owner across location sheets but releases it for real screens',()=>{
 const home={name:'Home',key:'home'};
 const select={name:'SelectLocation',key:'select'};
 expect(addressUnderlayOwnsHeader([home,select],1,'home')).toBe(true);
 expect(addressUnderlayOwnsHeader([home,select,{name:'AddressForm',key:'form'}],2,'home')).toBe(true);
 expect(addressUnderlayOwnsHeader([home,select,{name:'LocationSearch',key:'map'}],2,'home')).toBe(false);
 expect(addressUnderlayOwnsHeader([home,{name:'Store',key:'store'},select],2,'home')).toBe(false);
});

it('retains the Home theme through Add new address without displaying Home chrome over the map',()=>{
 const routes=[{name:'Home',key:'home'},{name:'SelectLocation',key:'select'},{name:'LocationSearch',key:'map'},{name:'AddressForm',key:'details'}];
 expect(locationFlowOwnsHomeTheme(routes,2,'home')).toBe(true);
 expect(locationFlowOwnsHomeTheme(routes,3,'home')).toBe(true);
 expect(addressSheetUnderlayIndex(routes,2)).toBe(2);
 expect(addressSheetUnderlayIndex(routes,3)).toBe(2);
 expect(locationFlowOwnsHomeTheme([{name:'Home',key:'home'},{name:'Store',key:'store'},{name:'LocationSearch',key:'map'}],2,'home')).toBe(false);
});
