import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RiderTipCard } from '../src/screens/cart/components/RiderTipCard';
import { CartDeliveryInstructionsCard } from '../src/screens/cart/delivery-preferences/CartDeliveryInstructionsCard';
import { useCartStore } from '../src/store/useCartStore';
import { updateAddress, type ApiAddress } from '../src/api/addresses';
jest.mock('../src/components/AppIcon',()=>({AppIcon:()=>null}));
jest.mock('../src/store/useCartStore',()=>({useCartStore:jest.requireActual('zustand').create((set:(value:unknown)=>void)=>({tipAmount:0,setTipAmount:(tipAmount:number)=>set({tipAmount})}))}));
jest.mock('../src/store/useAuthStore',()=>({useAuthStore:(selector:(state:unknown)=>unknown)=>selector({customerId:'test-customer'})}));
jest.mock('../src/api/addresses',()=>({updateAddress:jest.fn()}));
const address:ApiAddress={id:'home',label:'Home',line1:'House 12',landmark:'Gate',recipient_name:'Test recipient',recipient_phone:'+919000000001',delivery_instructions:null,latitude:13.2,longitude:74.7,map_address:'Udupi',is_default:true};
beforeEach(async()=>{jest.clearAllMocks();useCartStore.setState({tipAmount:0});await AsyncStorage.clear();});
it('keeps tipping optional, supports toggle removal and validates custom amounts',async()=>{
 const view=await render(<RiderTipCard/>);
 expect(useCartStore.getState().tipAmount).toBe(0);
 await fireEvent.press(view.getByRole('button',{name:'Tip ₹15'}));expect(useCartStore.getState().tipAmount).toBe(15);
 await fireEvent.press(view.getByRole('button',{name:'Tip ₹15'}));expect(useCartStore.getState().tipAmount).toBe(0);
 await fireEvent.press(view.getByRole('button',{name:'Other tip amount'}));
 await fireEvent.changeText(view.getByLabelText('Enter tip amount (₹)'),'501');
 await fireEvent.press(view.getByText('Done'));expect(useCartStore.getState().tipAmount).toBe(0);
 expect(view.getByText('Enter a whole-rupee amount from ₹0 to ₹500.')).toBeTruthy();
 await fireEvent.changeText(view.getByLabelText('Enter tip amount (₹)'),'35');
 await fireEvent.press(view.getByText('Done'));expect(useCartStore.getState().tipAmount).toBe(35);
});
it('stores a customer-specific suggestion without automatically applying it',async()=>{
 await AsyncStorage.setItem('checkout-tip-suggestion:test-customer','20');
 const view=await render(<RiderTipCard/>);
 await waitFor(()=>expect(view.getByText('Saved tip ₹20 · tap to apply or remove. Never added automatically.')).toBeTruthy());
 expect(useCartStore.getState().tipAmount).toBe(0);
 await fireEvent.press(view.getByRole('button',{name:'Tip ₹15'}));
 await fireEvent.press(view.getByRole('checkbox',{name:'Save this option for future orders'}));
 await waitFor(async()=>expect(await AsyncStorage.getItem('checkout-tip-suggestion:test-customer')).toBe('15'));
});
function instructions(){
 const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:Infinity}}});
 client.setQueryData(['addresses','test-customer'],[address]);
 const onPendingChange=jest.fn(),onChangeRecipient=jest.fn();
 return {client,onPendingChange,onChangeRecipient,element:<QueryClientProvider client={client}><CartDeliveryInstructionsCard address={address} onPendingChange={onPendingChange} onChangeRecipient={onChangeRecipient}/></QueryClientProvider>};
}
it('saves chosen instructions on the owned address and releases the checkout guard',async()=>{
 const test=instructions();jest.mocked(updateAddress).mockResolvedValue({...address,delivery_instructions:'Do not ring the doorbell.'});
 const view=await render(test.element);
 await fireEvent.press(view.getByRole('checkbox',{name:'Do not ring the bell'}));
 expect(test.onPendingChange).toHaveBeenLastCalledWith(true);
 await fireEvent.press(view.getByRole('checkbox',{name:'Save delivery instructions for this address'}));
 await waitFor(()=>expect(test.onPendingChange).toHaveBeenLastCalledWith(false));
 expect(updateAddress).toHaveBeenCalledWith('home',expect.objectContaining({delivery_instructions:'Do not ring the doorbell.',latitude:13.2,longitude:74.7,recipient_name:'Test recipient'}));
 expect(test.client.getQueryData<ApiAddress[]>(['addresses','test-customer'])?.[0].delivery_instructions).toBe('Do not ring the doorbell.');test.client.clear();
});
it('retains failed instruction edits and allows discarding them',async()=>{
 const test=instructions();jest.mocked(updateAddress).mockRejectedValue(new Error('offline'));
 const view=await render(test.element);
 await fireEvent.press(view.getByRole('checkbox',{name:'Do not ring the bell'}));
 await fireEvent.press(view.getByRole('checkbox',{name:'Save delivery instructions for this address'}));
 await waitFor(()=>expect(view.getByText('Could not save delivery instructions. Please try again.')).toBeTruthy());
 expect(test.onPendingChange).toHaveBeenLastCalledWith(true);
 await fireEvent.press(view.getByText('Discard'));expect(test.onPendingChange).toHaveBeenLastCalledWith(false);test.client.clear();
});
it('opens recipient editing and stages a special request without silently saving it',async()=>{
 const test=instructions();const view=await render(test.element);
 await fireEvent.press(view.getByRole('button',{name:'Change delivery recipient'}));expect(test.onChangeRecipient).toHaveBeenCalledTimes(1);
 await fireEvent.press(view.getByRole('button',{name:'Add special request'}));
 await fireEvent.changeText(view.getByPlaceholderText('Add special request'),'Please call at the gate.');
 await fireEvent.press(view.getByText('Done'));
 expect(test.onPendingChange).toHaveBeenLastCalledWith(true);expect(updateAddress).not.toHaveBeenCalled();
 expect(view.getByText('Please call at the gate.')).toBeTruthy();
 await act(async()=>test.client.clear());
});
