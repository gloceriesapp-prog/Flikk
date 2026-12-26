import { fireEvent, render } from '@testing-library/react-native';
import { SendServices } from '../src/screens/home/app-tiles/views/send/SendServices';
import { useSendRouteStore } from '../src/features/send-route/store';
// The booking flow as it will be once parcels can be ordered.
jest.mock('../src/features/send-route/booking', () => ({ SEND_BOOKING_OPEN: true }));
const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock('../src/store/useAuthStore', () => ({ useAuthStore: { getState: () => ({ sessionEpoch: 4 }) } }));
jest.mock('../src/components/AppImage', () => ({ AppImage: () => null }));
beforeEach(() => { mockNavigate.mockClear(); useSendRouteStore.getState().clear(); });
it.each(['Documents','Food','Keys','Gifts'] as const)('carries %s into the form and asks for pickup when the route is empty',async item=>{
 const view=await render(<SendServices/>);
 await fireEvent.press(view.getByRole('button',{name:item}));
 expect(useSendRouteStore.getState().details.itemType).toBe(item);
 expect(mockNavigate).toHaveBeenCalledWith('SelectLocation',{sendSelection:expect.objectContaining({field:'pickup',epoch:4})});
});
it('preserves a completed route and opens details for the selected item',async()=>{
 const store=useSendRouteStore.getState();
 store.confirm(store.begin('pickup',4),{latitude:13,longitude:74,addressLabel:'Sender'},4);
 store.confirm(store.begin('drop',4),{latitude:14,longitude:74,addressLabel:'Recipient'},4);
 const view=await render(<SendServices/>);await fireEvent.press(view.getByRole('button',{name:'Keys'}));
 expect(mockNavigate).toHaveBeenCalledWith('SendDeliveryDetails');
 expect(useSendRouteStore.getState().pickup?.addressLabel).toBe('Sender');
 expect(useSendRouteStore.getState().drop?.addressLabel).toBe('Recipient');
});

it('opens pickup for Send and drop-off for Receive from the cards below the input area',async()=>{
 const view=await render(<SendServices/>);
 await fireEvent.press(view.getByRole('button',{name:'Send a parcel'}));
 expect(mockNavigate).toHaveBeenLastCalledWith('SelectLocation',{sendSelection:expect.objectContaining({field:'pickup'})});
 await fireEvent.press(view.getByRole('button',{name:'Receive a parcel'}));
 expect(mockNavigate).toHaveBeenLastCalledWith('SelectLocation',{sendSelection:expect.objectContaining({field:'drop'})});
});

it.each([320,402,600])('keeps four equal columns inside a %s-point container',async width=>{
 const view=await render(<SendServices/>);
 await fireEvent(view.getByTestId('send-item-row'),'layout',{nativeEvent:{layout:{width,height:120,x:0,y:0}}});
 const columns=['documents','food','forgotten','gifts'].map(id=>view.getByTestId(`send-item-column-${id}`));
 const widths=columns.map(column=>column.props.style.width);
 expect(new Set(widths).size).toBe(1);
 expect(widths.reduce((sum:number,value:number)=>sum+value,0)+24).toBe(width);
 for(const label of ['Documents','Food','Keys','Gifts']){
   const option=view.getByRole('button',{name:label});
   // Layout styles must survive the native Pressable/NativeWind interop path.
   expect(typeof option.props.style).not.toBe('function');
 }
});
