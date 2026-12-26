import { act, fireEvent, render } from '@testing-library/react-native';
import { SendDeliveryDetailsScreen } from '../src/screens/send/SendDeliveryDetailsScreen';
import { SendCheckoutScreen } from '../src/screens/send/SendCheckoutScreen';
import { useSendRouteStore } from '../src/features/send-route/store';
import { detailsError, emptySendDetails, approximateDistance, normalizeIndianMobile } from '../src/features/send-route/details';
// The booking flow as it will be once parcels can be ordered.
jest.mock('../src/features/send-route/booking', () => ({ SEND_BOOKING_OPEN: true }));
jest.mock('react-native-keyboard-controller',()=>({KeyboardAwareScrollView:jest.requireActual('react-native').ScrollView}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:20,left:0,right:0})}));
jest.mock('../src/components/AppImage',()=>({AppImage:()=>null}));
jest.mock('../src/components/AppIcon',()=>({AppIcon:()=>null}));
jest.mock('../src/components/AccountPageHeader',()=>({AccountPageHeader:()=>null}));
jest.mock('../src/store/useAuthStore',()=>({useAuthStore:{getState:()=>({sessionEpoch:1})}}));
const navigation={navigate:jest.fn(),popTo:jest.fn(),goBack:jest.fn()};
const props={navigation} as unknown as Parameters<typeof SendDeliveryDetailsScreen>[0];
function route(){
 const store=useSendRouteStore.getState();
 store.confirm(store.begin('pickup',1),{latitude:13.3,longitude:74.7,addressLabel:'Pickup market'},1);
 store.confirm(store.begin('drop',1),{latitude:13.4,longitude:74.8,addressLabel:'Drop home'},1);
}
function contacts(){useSendRouteStore.getState().updateDetails({pickupContact:{name:'Sender',phone:'9876543210'},dropContact:{name:'Receiver',phone:'9876543211'}});}
beforeEach(()=>{jest.clearAllMocks();useSendRouteStore.getState().clear();route();});
it('requires valid contacts and shopping details before opening checkout',async()=>{
 const view=await render(<SendDeliveryDetailsScreen {...props}/>);
 await fireEvent.press(view.getByText('Review & checkout'));
 expect(view.getByLabelText('Pickup contact name')).toBeTruthy();expect(navigation.navigate).not.toHaveBeenCalled();
 await fireEvent.changeText(view.getByLabelText('Pickup contact name'),'Sender');
 await fireEvent.changeText(view.getByLabelText('Pickup phone number'),'9876543210');
 const dismissPickup=view.getByTestId('send-address-editor').props.onDismiss;
 await fireEvent.press(view.getByText('Save details'));
 await act(async()=>dismissPickup());
 await fireEvent.press(view.getByLabelText('Edit drop address'));
 await fireEvent.changeText(view.getByLabelText('Drop-off contact name'),'Receiver');
 await fireEvent.changeText(view.getByLabelText('Drop-off phone number'),'9876543211');
 const dismissDrop=view.getByTestId('send-address-editor').props.onDismiss;
 await fireEvent.press(view.getByText('Save details'));
 await act(async()=>dismissDrop());
 await fireEvent.press(view.getByRole('checkbox',{name:'Buy for me'}));
 await fireEvent.press(view.getByText('Review & checkout'));
 expect(view.getByText('Add the items you want the rider to buy.')).toBeTruthy();
 await fireEvent.changeText(view.getByLabelText('Shopping list'),'Two notebooks');
 await fireEvent.changeText(view.getByLabelText('Shopping budget in rupees'),'150');
 await fireEvent.press(view.getByText('Documents'));
 await fireEvent.press(view.getByText('Review & checkout'));
 expect(navigation.navigate).toHaveBeenLastCalledWith('SendCheckout');
 expect(useSendRouteStore.getState().details).toMatchObject({itemType:'Documents',shoppingList:'Two notebooks',budget:'150'});
});
it('edits locations through the existing map with a return destination and swaps contacts with the route',async()=>{
 contacts();const view=await render(<SendDeliveryDetailsScreen {...props}/>);
 await fireEvent.press(view.getByLabelText('Edit pickup address'));
 const dismissLocation=view.getByTestId('send-address-editor').props.onDismiss;
 await fireEvent.press(view.getByText('Change location'));
 await act(async()=>dismissLocation());
 expect(navigation.navigate).toHaveBeenCalledWith('SelectLocation',{sendSelection:expect.objectContaining({field:'pickup',returnTo:'SendDeliveryDetails',epoch:1})});
 await fireEvent.press(view.getByLabelText('Swap pickup and drop'));
 expect(useSendRouteStore.getState().details.pickupContact.name).toBe('Receiver');
 expect(useSendRouteStore.getState().pickup?.addressLabel).toBe('Drop home');
});
it('keeps pickup and drop notes independent, includes the tip in the draft, and opens isolated payment selection',async()=>{
 contacts();const view=await render(<SendCheckoutScreen {...props as unknown as Parameters<typeof SendCheckoutScreen>[0]}/>);
 await fireEvent.changeText(view.getByLabelText('Pickup instructions'),'Call at the gate');
 await fireEvent.press(view.getByRole('tab',{name:'Drop instructions'}));
 await fireEvent.changeText(view.getByLabelText('Drop instructions'),'Second floor');
 await fireEvent.press(view.getByText('₹4'));
 expect(useSendRouteStore.getState().details).toMatchObject({pickupNote:'Call at the gate',dropNote:'Second floor',tip:'4'});
 await fireEvent.press(view.getByText('Choose payment method'));
 expect(navigation.navigate).toHaveBeenLastCalledWith('PaymentMethod',{source:'send',sendRevision:useSendRouteStore.getState().revision,selectedMethod:null});
 await act(async()=>{useSendRouteStore.getState().choosePayment(useSendRouteStore.getState().revision,{method:'card'});});
 expect(view.getByText('Credit / debit card')).toBeTruthy();
 expect(view.getByText('Change payment method')).toBeTruthy();
 await fireEvent.press(view.getByText('Edit delivery details'));expect(navigation.popTo).toHaveBeenCalledWith('SendDeliveryDetails');
});
it('rejects invalid drafts and money values without fabricating a delivery total',()=>{
 const details=emptySendDetails();expect(detailsError(details)).toBe('Pickup contact name is required.');
 details.pickupContact={name:'Sender',phone:'9876543210'};details.dropContact={name:'Receiver',phone:'9876543211'};
 details.tip='-5';expect(detailsError(details)).toContain('tip');details.tip='';details.buyForMe=true;details.shoppingList='Books';details.budget='0';expect(detailsError(details)).toContain('budget');
 expect(approximateDistance({latitude:0,longitude:0,addressLabel:'A'},{latitude:0,longitude:0,addressLabel:'B'})).toBe('0 m');
});

it('accepts pasted Indian phone numbers with a country prefix',()=>{
 expect(normalizeIndianMobile('+91 98765 43210')).toBe('9876543210');
 expect(normalizeIndianMobile('00919876543210')).toBe('9876543210');
});

it('uses the reference checkbox, collapsible package options and optional item-type chips',async()=>{
 const view=await render(<SendDeliveryDetailsScreen {...props}/>);
 expect(view.getByRole('checkbox',{name:'Buy for me'}).props.accessibilityState.checked).toBe(false);
 expect(view.getByLabelText('Extra large unavailable').props.accessibilityState.disabled).toBe(true);
 await fireEvent.press(view.getByText('Fragile'));
 expect(useSendRouteStore.getState().details.itemType).toBe('Fragile');
 await fireEvent.press(view.getByRole('button',{name:'Package details'}));
 expect(view.queryByText('Fragile')).toBeNull();
 await fireEvent.press(view.getByRole('button',{name:'Package details'}));
 expect(view.getByRole('button',{name:'Fragile'}).props.accessibilityState.selected).toBe(true);
});
it('allows an optional preset tip to be cleared and keeps custom tips independent of instructions',async()=>{
 contacts();const view=await render(<SendCheckoutScreen {...props as unknown as Parameters<typeof SendCheckoutScreen>[0]}/>);
 for(const amount of ['₹2','₹4','₹6'])expect(view.getByText(amount)).toBeTruthy();
 await fireEvent.press(view.getByText('₹4'));await fireEvent.press(view.getByText('₹4'));
 expect(useSendRouteStore.getState().details.tip).toBe('');
 await fireEvent.press(view.getByText('Custom'));await fireEvent.changeText(view.getByLabelText('Custom tip in rupees'),'15');
 expect(useSendRouteStore.getState().details.tip).toBe('15');
});

it('keeps contact forms out of the page and discards cancelled contact edits',async()=>{
 contacts();const view=await render(<SendDeliveryDetailsScreen {...props}/>);
 expect(view.queryByLabelText('Pickup contact name')).toBeNull();
 expect(view.queryByText('Pickup contact')).toBeNull();expect(view.queryByText('Drop-off contact')).toBeNull();
 expect(view.getByText('Est. pickup')).toBeTruthy();expect(view.getByText('~12 mins')).toBeTruthy();
 await fireEvent.press(view.getByLabelText('Edit drop address'));
 await fireEvent.changeText(view.getByLabelText('Drop-off contact name'),'Changed receiver');
 const dismissCancel=view.getByTestId('send-address-editor').props.onDismiss;
 await fireEvent.press(view.getByLabelText('Close address editor'));
 await act(async()=>dismissCancel());
 expect(useSendRouteStore.getState().details.dropContact.name).toBe('Receiver');
 expect(view.queryByLabelText('Drop-off contact name')).toBeNull();
});
