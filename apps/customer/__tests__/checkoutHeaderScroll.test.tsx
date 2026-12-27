import { render, fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';
import { CheckoutScrollLayout } from '../src/screens/cart/components/CheckoutScrollLayout';
import type { CheckoutHeaderProps } from '../src/screens/cart/components/CheckoutHeader';
let mockScrollReaction: () => void;
jest.mock('react-native-reanimated', () => {
 const original=jest.requireActual('react-native-reanimated/mock');
 const React=jest.requireActual('react'), RN=jest.requireActual('react-native');
 return { ...original, default:{...original.default,View:RN.View,ScrollView:RN.ScrollView},
  useSharedValue:(value:number)=>React.useRef({value}).current,
  useAnimatedStyle:()=>({}),
  useAnimatedReaction:(prepare:()=>boolean,react:(value:boolean,previous:boolean|null)=>void)=>{
   const previous=React.useRef(null);
   mockScrollReaction=()=>{const value=prepare();react(value,previous.current);previous.current=value;};
  },
  useAnimatedScrollHandler:(handlers:{onScroll:(event:unknown)=>void})=>(event:{nativeEvent:unknown})=>{handlers.onScroll(event.nativeEvent);mockScrollReaction();},
  runOnJS:(callback:unknown)=>callback,
 };
});
jest.mock('../src/components/AppIcon',()=>({AppIcon:()=>null}));
jest.mock('../src/components/RupeePrice',()=>({RupeePrice:({amount}:{amount:number})=>{
 const {Text:NativeText}=jest.requireActual('react-native');return <NativeText>₹{amount}</NativeText>;
}}));
const props: CheckoutHeaderProps={hasItems:true,onBack:jest.fn(),onWishlist:jest.fn(),
 quote:{bill:{storeCount:1,itemTotal:80,originalItemTotal:100,baseDeliveryFee:20,additionalShopFee:0,deliveryFee:20,handlingFee:6,discountAmount:0,total:106}}};
it('scrolls the savings strip away, exposes one compact header and restores it at the top',async()=>{
 const view=await render(<CheckoutScrollLayout header={props}><Text testID="cart-body">Cart products</Text></CheckoutScrollLayout>);
 const body=view.getByTestId('cart-body');
 expect(view.getAllByRole('header')).toHaveLength(1);
 expect(view.getByTestId('checkout-savings')).toBeTruthy();
 await fireEvent.scroll(view.getByTestId('checkout-scroll'),{nativeEvent:{contentOffset:{x:0,y:80}}});
 expect(view.getAllByRole('header')).toHaveLength(1);
 expect(view.queryByTestId('checkout-savings')).toBeNull();
 await fireEvent.press(view.getByRole('button',{name:'Go back'}));
 expect(props.onBack).toHaveBeenCalledTimes(1);
 await fireEvent.press(view.getByRole('button',{name:'Wishlist'}));
 expect(props.onWishlist).toHaveBeenCalledTimes(1);
 await fireEvent.scroll(view.getByTestId('checkout-scroll'),{nativeEvent:{contentOffset:{x:0,y:0}}});
 expect(view.getByTestId('checkout-savings')).toBeTruthy();
 expect(view.getByTestId('cart-body')).toBe(body);
});
