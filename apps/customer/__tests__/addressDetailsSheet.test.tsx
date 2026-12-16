jest.mock('@react-navigation/native',()=>({useIsFocused:()=>true}));
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AddressDetailsSheet } from '../src/screens/address/details/AddressDetailsSheet';
import { AddressFormScreen } from '../src/screens/address/AddressFormScreen';
import { createAddress, updateAddress, type ApiAddress } from '../src/api/addresses';
import { fetchAccountInfo } from '../src/api/auth';
import { addressDetailsInitial, addressFlowReturnCount, indianPhoneDigits, savedAddressLabel } from '../src/screens/address/details/addressDetailsModel';
const mockSetLocation=jest.fn();
let mockKeyboardVisible=false;
jest.mock('react-native-keyboard-controller',()=>({KeyboardAwareScrollView:jest.requireActual('react-native').ScrollView,KeyboardAvoidingView:jest.requireActual('react-native').View,useKeyboardState:(select:(state:{isVisible:boolean})=>unknown)=>select({isVisible:mockKeyboardVisible})}));
jest.mock('../src/api/addresses',()=>({createAddress:jest.fn(),updateAddress:jest.fn()}));
jest.mock('../src/api/auth',()=>({fetchAccountInfo:jest.fn()}));
jest.mock('../src/screens/location/components/LiveLocationPin',()=>({DeliveryPinArtwork:()=>null}));
jest.mock('../src/components/AppIcon',()=>({AppIcon:()=>null}));
jest.mock('../src/store/useAuthStore',()=>({useAuthStore:Object.assign((select:(state:unknown)=>unknown)=>select({customerId:'customer'}),{getState:()=>({customerId:'customer'})})}));
jest.mock('../src/store/useLocationStore',()=>({useLocationStore:{getState:()=>({setLocation:mockSetLocation})}}));
function setup(address?:ApiAddress){
 const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:Infinity}}});
 const navigation={navigate:jest.fn(),goBack:jest.fn(),pop:jest.fn(),getState:()=>({routes:[{name:'Home'},{name:'Cart'},{name:'LocationSearch'},{name:'AddressForm'}]})};
 const props={navigation,route:{params:{latitude:13.2,longitude:74.7,addressLabel:'Temple Road, Udupi',city:'Udupi',address}}} as unknown as Parameters<typeof AddressFormScreen>[0];
 return {client,navigation,element:<QueryClientProvider client={client}><AddressFormScreen {...props}/></QueryClientProvider>};
}
beforeEach(()=>{
 jest.clearAllMocks();mockKeyboardVisible=false;mockSetLocation.mockResolvedValue(undefined);
 jest.mocked(fetchAccountInfo).mockResolvedValue({name:'Asha Test',phone:'+919000000001'} as Awaited<ReturnType<typeof fetchAccountInfo>>);
 jest.mocked(createAddress).mockImplementation(async input=>({...input,id:'new',is_default:true} as ApiAddress));
 jest.mocked(updateAddress).mockImplementation(async(id,input)=>({...input,id,is_default:true} as ApiAddress));
});
it('saves a new +91 address once, selects its pin and returns to cart without a second confirmation',async()=>{
 const test=setup(),view=await render(test.element);
 await waitFor(()=>expect(view.getByDisplayValue('Asha')).toBeTruthy());
 expect(view.getByText('+91')).toBeTruthy();
 await fireEvent.changeText(view.getByLabelText('Apt. & Floor No. / Villa No.'),'4B');
 await fireEvent.changeText(view.getByLabelText('Building / Cluster name'),'Shanti Nivas');
 await fireEvent.press(view.getByRole('button',{name:'Save address'}));
 await fireEvent.press(view.getByRole('button',{name:'Save address'}));
 await waitFor(()=>expect(test.navigation.pop).toHaveBeenCalledWith(2));
 expect(createAddress).toHaveBeenCalledTimes(1);
 expect(createAddress).toHaveBeenCalledWith(expect.objectContaining({line1:'4B, Shanti Nivas, Temple Road, Udupi',map_address:'Temple Road, Udupi',recipient_name:'Asha Test',recipient_phone:'+919000000001',make_default:true,landmark:''}));
 expect(mockSetLocation).toHaveBeenCalledWith(expect.objectContaining({latitude:13.2,longitude:74.7}));
 expect(test.client.getQueryData<ApiAddress[]>(['addresses','customer'])?.[0].id).toBe('new');
 expect(view.queryByText('Who are you ordering for?')).toBeNull();await view.unmount();test.client.clear();
});
it('keeps the form open on failure and does not change the selected delivery pin',async()=>{
 jest.mocked(createAddress).mockRejectedValue(new Error('offline'));
 const test=setup(),view=await render(test.element);await waitFor(()=>expect(view.getByDisplayValue('Asha')).toBeTruthy());
 await fireEvent.changeText(view.getByLabelText('Apt. & Floor No. / Villa No.'),'House 12');
 await fireEvent.press(view.getByRole('button',{name:'Save address'}));
 await waitFor(()=>expect(view.getByText('Could not save this address. Please try again.')).toBeTruthy());
 expect(mockSetLocation).not.toHaveBeenCalled();expect(test.navigation.pop).not.toHaveBeenCalled();await view.unmount();test.client.clear();
});
it('retries a saved address after a pin-persistence failure without creating a duplicate',async()=>{
 mockSetLocation.mockRejectedValueOnce(new Error('storage')).mockResolvedValue(undefined);
 const test=setup(),view=await render(test.element);await waitFor(()=>expect(view.getByDisplayValue('Asha')).toBeTruthy());
 await fireEvent.changeText(view.getByLabelText('Apt. & Floor No. / Villa No.'),'House 12');
 await fireEvent.press(view.getByRole('button',{name:'Save address'}));
 await waitFor(()=>expect(view.getByText('Could not save this address. Please try again.')).toBeTruthy());
 await fireEvent.press(view.getByRole('button',{name:'Save address'}));await waitFor(()=>expect(test.navigation.pop).toHaveBeenCalled());
 expect(createAddress).toHaveBeenCalledTimes(1);expect(updateAddress).toHaveBeenCalledWith('new',expect.anything());await view.unmount();test.client.clear();
});
it('does not save invalid phone numbers or addresses without house details',async()=>{
 const test=setup(),view=await render(test.element);await waitFor(()=>expect(view.getByDisplayValue('Asha')).toBeTruthy());
 await fireEvent.press(view.getByRole('button',{name:'Save address'}));expect(createAddress).not.toHaveBeenCalled();
 await fireEvent.changeText(view.getByLabelText('Apt. & Floor No. / Villa No.'),'House 12');
 await fireEvent.changeText(view.getByLabelText('Phone number'),'123');
 await fireEvent.press(view.getByRole('button',{name:'Save address'}));expect(createAddress).not.toHaveBeenCalled();await view.unmount();test.client.clear();
});
it('preserves saved house details, nicknames and recipient names when editing',()=>{
 const initial=addressDetailsInitial({line1:'4B, Shanti Nivas, Temple Road, Udupi',recipient_name:'Asha Test',recipient_phone:'+919000000001',label:'Home · Parents'} as ApiAddress,'Temple Road, Udupi');
 expect(initial).toEqual({apartment:'4B',building:'Shanti Nivas',firstName:'Asha',lastName:'Test',phone:'9000000001',label:'Home',nickname:'Parents'});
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
