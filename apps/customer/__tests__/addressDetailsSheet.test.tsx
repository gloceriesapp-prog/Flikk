import { useSendRouteStore, type SendSelection } from '../src/features/send-route/store';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AddressDetailsSheet } from '../src/screens/address/details/AddressDetailsSheet';
import { AddressFormScreen } from '../src/screens/address/AddressFormScreen';
import { createAddress, updateAddress, type ApiAddress } from '../src/api/addresses';
import { fetchAccountInfo } from '../src/api/auth';
import { addressDetailsInitial, addressFlowReturnCount, floorText, indianPhoneDigits, savedAddressLabel } from '../src/screens/address/details/addressDetailsModel';
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>true}));
const mockSetLocation=jest.fn();
let mockKeyboardVisible=false;
let mockCustomerId:string|null='customer';
let mockSessionEpoch=1;
jest.mock('react-native-keyboard-controller',()=>({KeyboardAwareScrollView:jest.requireActual('react-native').ScrollView,KeyboardAvoidingView:jest.requireActual('react-native').View,useKeyboardState:(select:(state:{isVisible:boolean})=>unknown)=>select({isVisible:mockKeyboardVisible})}));
jest.mock('../src/api/addresses',()=>({createAddress:jest.fn(),updateAddress:jest.fn()}));
jest.mock('../src/api/auth',()=>({fetchAccountInfo:jest.fn()}));
jest.mock('../src/screens/location/components/LiveLocationPin',()=>({DeliveryPinArtwork:()=>null}));
jest.mock('../src/components/AppIcon',()=>({AppIcon:()=>null}));
jest.mock('../src/store/useAuthStore',()=>({useAuthStore:Object.assign((select:(state:unknown)=>unknown)=>select({customerId:mockCustomerId}),{getState:()=>({customerId:mockCustomerId,sessionEpoch:mockSessionEpoch})})}));
jest.mock('../src/store/useLocationStore',()=>({useLocationStore:{getState:()=>({setLocation:mockSetLocation})}}));
function setup(address?:ApiAddress,sendSelection?:SendSelection){
 const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:Infinity}}});
 const navigation={navigate:jest.fn(),goBack:jest.fn(),pop:jest.fn(),popTo:jest.fn(),getState:()=>({routes:[{name:'Home'},{name:'Cart'},{name:'LocationSearch'},{name:'AddressForm'}]})};
 const props={navigation,route:{params:{latitude:13.2,longitude:74.7,addressLabel:'Temple Road, Udupi',city:'Udupi',address,sendSelection}}} as unknown as Parameters<typeof AddressFormScreen>[0];
 return {client,navigation,element:<QueryClientProvider client={client}><AddressFormScreen {...props}/></QueryClientProvider>};
}
beforeEach(()=>{
 jest.clearAllMocks();mockCustomerId='customer';mockSessionEpoch=1;useSendRouteStore.getState().clear();mockKeyboardVisible=false;mockSetLocation.mockResolvedValue(undefined);
 jest.mocked(fetchAccountInfo).mockResolvedValue({name:'Asha Test',phone:'+919000000001'} as Awaited<ReturnType<typeof fetchAccountInfo>>);
 jest.mocked(createAddress).mockImplementation(async input=>({...input,id:'new',is_default:true} as ApiAddress));
 jest.mocked(updateAddress).mockImplementation(async(id,input)=>({...input,id,is_default:true} as ApiAddress));
});
it('saves a new +91 address once, selects its pin and returns to cart without a second confirmation',async()=>{
 const test=setup(),view=await render(test.element);
 await waitFor(()=>expect(view.getByDisplayValue('Asha Test')).toBeTruthy());
 expect(view.getByText('+91')).toBeTruthy();
 await fireEvent.changeText(view.getByLabelText('Floor number (Optional)'),'4B');
 await fireEvent.changeText(view.getByLabelText('Landmark'),'Opposite school');
 await fireEvent.changeText(view.getByLabelText('Other details (Optional)'),'Shanti Nivas');
 await fireEvent.press(view.getByRole('button',{name:'Save address'}));
 await fireEvent.press(view.getByRole('button',{name:'Save address'}));
 await waitFor(()=>expect(test.navigation.pop).toHaveBeenCalledWith(2));
 expect(createAddress).toHaveBeenCalledTimes(1);
 expect(createAddress).toHaveBeenCalledWith(expect.objectContaining({line1:'Floor 4B, Shanti Nivas, Temple Road, Udupi',map_address:'Temple Road, Udupi',recipient_name:'Asha Test',recipient_phone:'+919000000001',make_default:true,landmark:'Opposite school'}));
 expect(mockSetLocation).toHaveBeenCalledWith(expect.objectContaining({latitude:13.2,longitude:74.7}));
 expect(test.client.getQueryData<ApiAddress[]>(['addresses','customer'])?.[0].id).toBe('new');
 expect(view.queryByText('Who are you ordering for?')).toBeNull();await view.unmount();test.client.clear();
});
it('keeps the form open on failure and does not change the selected delivery pin',async()=>{
 jest.mocked(createAddress).mockRejectedValue(new Error('offline'));
 const test=setup(),view=await render(test.element);await waitFor(()=>expect(view.getByDisplayValue('Asha Test')).toBeTruthy());
 await fireEvent.changeText(view.getByLabelText('Floor number (Optional)'),'House 12');
 await fireEvent.changeText(view.getByLabelText('Landmark'),'Opposite school');
 await fireEvent.press(view.getByRole('button',{name:'Save address'}));
 await waitFor(()=>expect(view.getByText('Could not save this address. Please try again.')).toBeTruthy());
 expect(mockSetLocation).not.toHaveBeenCalled();expect(test.navigation.pop).not.toHaveBeenCalled();await view.unmount();test.client.clear();
});
it('retries a saved address after a pin-persistence failure without creating a duplicate',async()=>{
 mockSetLocation.mockRejectedValueOnce(new Error('storage')).mockResolvedValue(undefined);
 const test=setup(),view=await render(test.element);await waitFor(()=>expect(view.getByDisplayValue('Asha Test')).toBeTruthy());
 await fireEvent.changeText(view.getByLabelText('Floor number (Optional)'),'House 12');
 await fireEvent.changeText(view.getByLabelText('Landmark'),'Opposite school');
 await fireEvent.press(view.getByRole('button',{name:'Save address'}));
 await waitFor(()=>expect(view.getByText('Could not save this address. Please try again.')).toBeTruthy());
 await fireEvent.press(view.getByRole('button',{name:'Save address'}));await waitFor(()=>expect(test.navigation.pop).toHaveBeenCalled());
 expect(createAddress).toHaveBeenCalledTimes(1);expect(updateAddress).toHaveBeenCalledWith('new',expect.anything());await view.unmount();test.client.clear();
});
it('does not save without a landmark or with an invalid phone number',async()=>{
 const test=setup(),view=await render(test.element);await waitFor(()=>expect(view.getByDisplayValue('Asha Test')).toBeTruthy());
 await fireEvent.press(view.getByRole('button',{name:'Save address'}));expect(createAddress).not.toHaveBeenCalled();
 await fireEvent.changeText(view.getByLabelText('Floor number (Optional)'),'House 12');
 await fireEvent.changeText(view.getByLabelText('Landmark'),'Opposite school');
 await fireEvent.changeText(view.getByLabelText('Phone number'),'123');
 await fireEvent.press(view.getByRole('button',{name:'Save address'}));expect(createAddress).not.toHaveBeenCalled();await view.unmount();test.client.clear();
});
it('writes a bare floor as "Floor 2" and reads it back into the floor field',()=>{
 expect(floorText('2')).toBe('Floor 2');expect(floorText('2nd floor')).toBe('2nd floor');expect(floorText(' ')).toBe('');
 const saved=addressDetailsInitial({line1:'Floor 2, Sea View, Temple Road, Udupi'} as ApiAddress,'Temple Road, Udupi');
 expect(saved).toMatchObject({floor:'2',other:'Sea View'});
});
it('preserves saved house details, nicknames and recipient names when editing',()=>{
 const initial=addressDetailsInitial({line1:'4B, Shanti Nivas, Temple Road, Udupi',recipient_name:'Asha Test',recipient_phone:'+919000000001',label:'Home · Parents'} as ApiAddress,'Temple Road, Udupi');
 expect(initial).toEqual({floor:'',other:'4B, Shanti Nivas',name:'Asha Test',phone:'9000000001',label:'Home',nickname:'Parents'});
 expect(savedAddressLabel('Other','Parents')).toBe('Parents');expect(indianPhoneDigits('+91 90000 00001')).toBe('9000000001');
 expect(addressFlowReturnCount(['Home','SelectLocation','LocationSearch','AddressForm'])).toBe(3);
});

it('keeps a small keyboard gap while open and restores the resting sheet when closed',async()=>{
 const element=()=> <AddressDetailsSheet canSave saving={false} onSave={jest.fn()} onBack={jest.fn()}>{null}</AddressDetailsSheet>;
 const view=await render(element());
 const closedStyle=view.getByTestId('address-details-sheet').props.style;
 mockKeyboardVisible=true;
 await view.rerender(element());
 expect(view.getByTestId('address-details-sheet')).toHaveStyle({marginBottom:6});
 expect(view.getByTestId('address-details-scroll').props.keyboardDismissMode).toBe('none');
 mockKeyboardVisible=false;
 await view.rerender(element());
 expect(view.getByTestId('address-details-sheet').props.style).toEqual(closedStyle);
 await view.unmount();
});

it('uses a newly saved Send address for only its selected endpoint and leaves the grocery location untouched',async()=>{
 const sendSelection=useSendRouteStore.getState().begin('drop',1,'SendDeliveryDetails');
 jest.mocked(createAddress).mockImplementation(async input=>({...input,id:'send-new',is_default:false} as ApiAddress));
 const test=setup(undefined,sendSelection),view=await render(test.element);
 await waitFor(()=>expect(view.getByDisplayValue('Asha Test')).toBeTruthy());
 await fireEvent.changeText(view.getByLabelText('Floor number (Optional)'),'4B');
 await fireEvent.changeText(view.getByLabelText('Landmark'),'Opposite school');
 await fireEvent.changeText(view.getByLabelText('Other details (Optional)'),'Shanti Nivas');
 await fireEvent.press(view.getByRole('button',{name:'Use address'}));
 await waitFor(()=>expect(test.navigation.popTo).toHaveBeenCalledWith('SendDeliveryDetails'));
 expect(createAddress).toHaveBeenCalledWith(expect.objectContaining({make_default:false}));
 expect(useSendRouteStore.getState().drop).toMatchObject({addressId:'send-new',addressLabel:'Floor 4B, Shanti Nivas, Temple Road, Udupi'});
 expect(useSendRouteStore.getState().details.dropContact).toEqual({name:'Asha Test',phone:'9000000001'});
 expect(useSendRouteStore.getState().pickup).toBeUndefined();expect(mockSetLocation).not.toHaveBeenCalled();
 await view.unmount();test.client.clear();
});
it('lets a guest complete the same Send form as a local draft without saving an account address',async()=>{
 mockCustomerId=null;const sendSelection=useSendRouteStore.getState().begin('pickup',1);
 const test=setup(undefined,sendSelection),view=await render(test.element);
 await fireEvent.changeText(view.getByLabelText('Floor number (Optional)'),'12');
 await fireEvent.changeText(view.getByLabelText('Landmark'),'Opposite school');
 await fireEvent.changeText(view.getByLabelText('Receiver name'),'Guest');
 await fireEvent.changeText(view.getByLabelText('Phone number'),'9876543210');
 await fireEvent.press(view.getByRole('button',{name:'Use address'}));
 await waitFor(()=>expect(test.navigation.popTo).toHaveBeenCalledWith('Home'));
 expect(createAddress).not.toHaveBeenCalled();expect(mockSetLocation).not.toHaveBeenCalled();expect(fetchAccountInfo).not.toHaveBeenCalled();
 expect(useSendRouteStore.getState().details.pickupContact).toEqual({name:'Guest',phone:'9876543210'});
 await view.unmount();test.client.clear();
});
it('rejects an expired Send form without saving or replacing any route address',async()=>{
 const sendSelection=useSendRouteStore.getState().begin('pickup',1);
 const test=setup(undefined,sendSelection),view=await render(test.element);
 await waitFor(()=>expect(view.getByDisplayValue('Asha Test')).toBeTruthy());
 await fireEvent.changeText(view.getByLabelText('Floor number (Optional)'),'12');
 await fireEvent.changeText(view.getByLabelText('Landmark'),'Opposite school');
 useSendRouteStore.getState().cancel(sendSelection);
 await fireEvent.press(view.getByRole('button',{name:'Use address'}));
 expect(view.getByText('This location selection has expired. Go back and choose the location again.')).toBeTruthy();
 expect(createAddress).not.toHaveBeenCalled();expect(useSendRouteStore.getState().pickup).toBeUndefined();
 await view.unmount();test.client.clear();
});

it('ignores a late Send save response after a different endpoint selection starts',async()=>{
 const sendSelection=useSendRouteStore.getState().begin('pickup',1);
 let finishSave!:(address:ApiAddress)=>void;
 jest.mocked(createAddress).mockImplementation(()=>new Promise(resolve=>{finishSave=resolve;}));
 const test=setup(undefined,sendSelection),view=await render(test.element);
 await waitFor(()=>expect(view.getByDisplayValue('Asha Test')).toBeTruthy());
 await fireEvent.changeText(view.getByLabelText('Floor number (Optional)'),'12');
 await fireEvent.changeText(view.getByLabelText('Landmark'),'Opposite school');
 await fireEvent.press(view.getByRole('button',{name:'Use address'}));
 await waitFor(()=>expect(createAddress).toHaveBeenCalled());
 const next=useSendRouteStore.getState().begin('drop',1);
 await act(async()=>finishSave({id:'late',label:'Home',line1:'12, Temple Road',recipient_name:'Asha',recipient_phone:'+919000000001',latitude:13.2,longitude:74.7,is_default:false,landmark:null,map_address:'Temple Road',delivery_instructions:null}));
 expect(useSendRouteStore.getState().pending).toEqual(next);
 expect(useSendRouteStore.getState().pickup).toBeUndefined();expect(test.navigation.popTo).not.toHaveBeenCalled();expect(mockSetLocation).not.toHaveBeenCalled();
 await view.unmount();test.client.clear();
});
