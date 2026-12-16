import { addressSheetUnderlayIndex } from '../src/navigation/home/addressSheetUnderlay';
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
