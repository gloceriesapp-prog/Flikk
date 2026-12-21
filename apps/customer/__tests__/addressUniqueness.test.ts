import { createAddress, updateAddress } from '../src/api/addresses';
import { apiRequest } from '../src/api/client';
jest.mock('../src/api/client',()=>({apiRequest:jest.fn()}));
const request=jest.mocked(apiRequest);
const pin={latitude:13.2,longitude:74.7};
const existing={id:'saved',label:'Home',line1:'Original flat',recipient_name:'Original recipient',is_default:true,...pin};
const input={line1:'New details',recipient_name:'Customer',...pin};
beforeEach(()=>request.mockReset());
it('returns the saved address without creating or overwriting it at the same pin',async()=>{
 request.mockResolvedValueOnce([existing]);
 expect(await createAddress({...input,make_default:true})).toEqual(existing);
 expect(request).toHaveBeenCalledTimes(1);
});
it('makes the existing address default without creating a duplicate',async()=>{
 request.mockResolvedValueOnce([{...existing,is_default:false}]).mockResolvedValueOnce(existing);
 expect(await createAddress({...input,make_default:true})).toEqual(existing);
 expect(request).toHaveBeenLastCalledWith('/addresses/saved/default',{method:'PATCH'});
});
it('creates an address for a different location',async()=>{
 request.mockResolvedValueOnce([existing]).mockResolvedValueOnce({...input,id:'new'});
 await createAddress({...input,latitude:14});
 expect(request).toHaveBeenLastCalledWith('/addresses',{method:'POST',body:{...input,latitude:14}});
});
it('does not create a duplicate when the saved-address check fails',async()=>{
 request.mockRejectedValueOnce(new Error('Offline'));
 await expect(createAddress(input)).rejects.toThrow('Offline');
 expect(request).toHaveBeenCalledTimes(1);
});
it('prevents moving an address onto another saved address',async()=>{
 request.mockResolvedValueOnce([existing]);
 await expect(updateAddress('other',input)).rejects.toThrow('already saved');
 expect(request).toHaveBeenCalledTimes(1);
});
it('allows editing the details of the same address',async()=>{
 request.mockResolvedValueOnce([existing]).mockResolvedValueOnce({...existing,...input});
 await updateAddress('saved',input);
 expect(request).toHaveBeenLastCalledWith('/addresses/saved',{method:'PATCH',body:input});
});
