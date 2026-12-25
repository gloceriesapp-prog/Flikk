import { useSendRouteStore } from '../src/features/send-route/store';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Share } from 'react-native';
import { SelectLocationScreen } from '../src/screens/location/SelectLocationScreen';
import { fetchAddresses } from '../src/api/addresses';
import { searchPlaces, requestLocationPermission } from '../src/location/geocoding';
import { getDeviceLocationFix } from '../src/location/deviceLocation';
jest.mock('../src/location/deviceLocation',()=>({getDeviceLocationFix:jest.fn()}));
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>true}));
jest.mock('../src/screens/location/selection/useAddressDistanceFix',()=>({useAddressDistanceFix:()=>null}));
jest.mock('../src/api/addresses',()=>({fetchAddresses:jest.fn()}));
let mockCustomerId:string|null='customer';
jest.mock('../src/store/useAuthStore',()=>({useAuthStore:Object.assign((select:(state:unknown)=>unknown)=>select({customerId:mockCustomerId,sessionEpoch:1}),{getState:()=>({customerId:mockCustomerId,sessionEpoch:1})})}));
jest.mock('../src/store/useLocationStore',()=>({useLocationStore:(select:(state:unknown)=>unknown)=>select({location:{latitude:13.2,longitude:74.7,addressLabel:'Udupi',city:'Udupi'}})}));
jest.mock('../src/store/useRecentSearchesStore',()=>({useRecentSearchesStore:(select:(state:unknown)=>unknown)=>select({entries:[]})}));
jest.mock('../src/location/geocoding',()=>({getCurrentCoordinates:async()=>({latitude:13.2,longitude:74.7}),requestLocationPermission:jest.fn(),distanceKm:()=>0.1,formatDistance:()=> '100 m',searchPlaces:jest.fn(async()=>['Temple Road, Udupi']),geocodeAddress:async()=>({latitude:13.3,longitude:74.8})}));
const address={id:'home',label:'Home',line1:'House 12',map_address:'Udupi',recipient_name:'Test recipient',recipient_phone:'+919000000001',latitude:13.2,longitude:74.7,is_default:true};
function setup(params: Record<string,unknown> | undefined = undefined){
 const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:Infinity}}});
 const navigation={navigate:jest.fn(),goBack:jest.fn(),addListener:jest.fn(() => jest.fn())};
 const props={navigation,route:{params,name:'SelectLocation',key:'location'}} as unknown as Parameters<typeof SelectLocationScreen>[0];
 return {client,navigation,element:<QueryClientProvider client={client}><SelectLocationScreen {...props}/></QueryClientProvider>};
}
beforeEach(()=>{jest.clearAllMocks();mockCustomerId='customer';jest.mocked(fetchAddresses).mockResolvedValue([address] as Awaited<ReturnType<typeof fetchAddresses>>);jest.spyOn(Share,'share').mockResolvedValue({action:Share.sharedAction});});
afterEach(()=>jest.restoreAllMocks());
it('opens the map for saved addresses and preserves address-book intent for Add',async()=>{
 const test=setup(),view=await render(test.element);
 await waitFor(()=>expect(view.getByRole('button',{name:'Deliver to Home'})).toBeTruthy());
 await fireEvent.press(view.getByRole('button',{name:'Deliver to Home'}));
 expect(test.navigation.navigate).toHaveBeenCalledWith('LocationSearch',expect.objectContaining({latitude:13.2,longitude:74.7}));
 await fireEvent.press(view.getByRole('button',{name:'Add new address'}));
 expect(test.navigation.navigate).toHaveBeenCalledWith('LocationSearch',expect.objectContaining({intent:'address-book'}));
 await view.unmount();test.client.clear();
});
it('shares address text and pin without sharing recipient contact details',async()=>{
 const test=setup(),view=await render(test.element);
 await waitFor(()=>expect(view.getByRole('button',{name:'Share Home address'})).toBeTruthy());
 await fireEvent.press(view.getByRole('button',{name:'Share Home address'}));
 const message=jest.mocked(Share.share).mock.calls[0][0] as {message:string};
 expect(message.message).toContain('House 12');expect(message.message).toContain('13.2,74.7');
 expect(message.message).not.toContain(address.recipient_name);expect(message.message).not.toContain(address.recipient_phone);
 await fireEvent.press(view.getByRole('button',{name:'Request an address'}));
 expect(Share.share).toHaveBeenLastCalledWith({message:expect.stringContaining('Please share your delivery address')});
 await view.unmount();test.client.clear();
});
it('debounces typed search and resolves a chosen suggestion to the map',async()=>{
 const test=setup(),view=await render(test.element);
 await fireEvent.changeText(view.getByPlaceholderText('Search for your building, area…'),'Temple');
 await waitFor(()=>expect(view.getByText('Temple Road, Udupi')).toBeTruthy());
 expect(searchPlaces).toHaveBeenCalledWith('Temple');
 await fireEvent.press(view.getByRole('button',{name:'Temple Road, Udupi'}));
 expect(test.navigation.navigate).toHaveBeenCalledWith('LocationSearch',{latitude:13.3,longitude:74.8,addressLabel:'Temple Road, Udupi'});
 await view.unmount();test.client.clear();
});
it('dismisses the sheet without changing the delivery address',async()=>{
 const test=setup(),view=await render(test.element);
 const modal=view.getByTestId('location-selection-modal');
 expect(modal.props.transparent).toBe(true);
 expect(modal.props.statusBarTranslucent).toBe(true);
 await fireEvent.press(view.getByRole('button',{name:'Close'}));
 expect(test.navigation.goBack).toHaveBeenCalledTimes(1);expect(test.navigation.navigate).not.toHaveBeenCalled();await view.unmount();test.client.clear();
});

it('forwards the Send endpoint to saved and new locations, then cancels it when leaving',async()=>{
 const store=useSendRouteStore.getState();store.clear();
 const sendSelection=store.begin('drop',1);
 const test=setup({sendSelection}),view=await render(test.element);
 expect(view.getByText('Select drop-off location')).toBeTruthy();
 await waitFor(()=>expect(view.getByRole('button',{name:'Deliver to Home'})).toBeTruthy());
 await fireEvent.press(view.getByRole('button',{name:'Deliver to Home'}));
 expect(test.navigation.navigate).toHaveBeenLastCalledWith('LocationSearch',expect.objectContaining({sendSelection,selectedAddressId:'home'}));
 expect(test.navigation.navigate.mock.calls[0][1].intent).toBeUndefined();
 await fireEvent.press(view.getByRole('button',{name:'Add new address'}));
 expect(test.navigation.navigate).toHaveBeenLastCalledWith('LocationSearch',{sendSelection});
 const listener=(test.navigation.addListener.mock.calls as unknown as [string,()=>void][])[0];
 expect(listener[0]).toBe('beforeRemove');listener[1]();
 expect(store.confirm(sendSelection,{latitude:13,longitude:74,addressLabel:'Stale selection'},1)).toBe(false);
 await view.unmount();test.client.clear();
});

it('opens the map at a fresh device fix without changing the address before confirmation',async()=>{
 jest.mocked(requestLocationPermission).mockResolvedValue(true);
 jest.mocked(getDeviceLocationFix).mockResolvedValue({latitude:13.25,longitude:74.75,accuracy:10,timestamp:Date.now()});
 const test=setup(),view=await render(test.element);
 await fireEvent.press(view.getByRole('button',{name:'Use your current location'}));
 await waitFor(()=>expect(test.navigation.navigate).toHaveBeenCalledWith('LocationSearch',{latitude:13.25,longitude:74.75,fromGps:true}));
 expect(getDeviceLocationFix).toHaveBeenCalledWith({fresh:true});
 await view.unmount();test.client.clear();
});
it('keeps manual search available when location permission is denied',async()=>{
 jest.mocked(requestLocationPermission).mockResolvedValue(false);
 const test=setup(),view=await render(test.element);
 await fireEvent.press(view.getByRole('button',{name:'Use your current location'}));
 await waitFor(()=>expect(view.getByText('Allow location access in Settings, or search for your address above.')).toBeTruthy());
 expect(getDeviceLocationFix).not.toHaveBeenCalled();
 expect(test.navigation.navigate).not.toHaveBeenCalled();
 await view.unmount();test.client.clear();
});
it('lets a guest change location without forcing login or address-book intent',async()=>{
 mockCustomerId=null;
 const test=setup(),view=await render(test.element);
 expect(view.getByText('Sign in at checkout to save addresses. You can change your delivery location above anytime.')).toBeTruthy();
 await fireEvent.press(view.getByRole('button',{name:'Add new address'}));
 expect(test.navigation.navigate).toHaveBeenCalledWith('LocationSearch',{fromGps:true});
 await view.unmount();test.client.clear();
});

it('retains the Send pickup endpoint when using the device location',async()=>{
 const store=useSendRouteStore.getState();store.clear();
 const sendSelection=store.begin('pickup',1);
 jest.mocked(requestLocationPermission).mockResolvedValue(true);
 jest.mocked(getDeviceLocationFix).mockResolvedValue({latitude:13.25,longitude:74.75,accuracy:10,timestamp:Date.now()});
 const test=setup({sendSelection}),view=await render(test.element);
 await fireEvent.press(view.getByRole('button',{name:'Use your current location'}));
 await waitFor(()=>expect(test.navigation.navigate).toHaveBeenCalledWith('LocationSearch',{latitude:13.25,longitude:74.75,fromGps:true,sendSelection}));
 await view.unmount();test.client.clear();store.clear();
});
