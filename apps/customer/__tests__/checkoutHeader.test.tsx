import { render, fireEvent } from '@testing-library/react-native';
import { View } from 'react-native';
import { CheckoutHeader } from '../src/screens/cart/components/CheckoutHeader';
import type { CheckoutQuote } from '../src/api/checkout';

jest.mock('../src/components/AppIcon', () => ({AppIcon:()=>null}));
jest.mock('../src/components/RupeePrice', () => ({RupeePrice:({amount}:{amount:number})=>{
 const {Text}=jest.requireActual('react-native');return <Text>₹{amount}</Text>;
}}));
const bill: CheckoutQuote['bill']={storeCount:1,itemTotal:80,originalItemTotal:100,baseDeliveryFee:20,additionalShopFee:0,deliveryFee:20,handlingFee:6.7,discountAmount:5,total:101.7};
const props={hasItems:true,window:{min:35,max:35},quote:{bill},onBack:jest.fn(),onWishlist:jest.fn()};
beforeEach(()=>jest.clearAllMocks());
it.each([360,430])('shows the real ETA and server-bill savings at %s dp',async width=>{
 const view=await render(<View style={{width}}><CheckoutHeader {...props}/></View>);
 expect(view.getByRole('header',{name:'Estimated delivery in 35 minutes'})).toBeTruthy();
 // The flip clock shows each digit of the upper bound on its own panel.
  for (const digit of ['3','5']) expect(view.getAllByText(digit,{includeHiddenElements:true}).length).toBeGreaterThan(0);
 expect(view.getByText('Saved on your basket')).toBeTruthy();
 expect(view.getByText('₹25')).toBeTruthy();
 expect(view.queryByText('22')).toBeNull();
});
it('keeps the complete slower-category range rather than shortening the delivery promise',async()=>{
 const view=await render(<CheckoutHeader {...props} window={{min:45,max:60}}/>);
 expect(view.getByRole('header',{name:'Estimated delivery in 45–60 minutes'})).toBeTruthy();
 // Never the shorter 45: the clock shows the upper bound, 60.
  for (const digit of ['6','0']) expect(view.getAllByText(digit,{includeHiddenElements:true}).length).toBeGreaterThan(0);
  expect(view.queryByText('4',{includeHiddenElements:true})).toBeNull();
});
it.each(['Store closed','Pre-order · Tomorrow morning','Choose a delivery time'])('shows %s instead of an immediate ETA',async statusLabel=>{
 const view=await render(<CheckoutHeader {...props} statusLabel={statusLabel}/>);
 expect(view.getByRole('header',{name:statusLabel})).toBeTruthy();
 expect(view.queryByTestId('checkout-eta-badge',{includeHiddenElements:true})).toBeNull();
});
it('does not invent savings without a matched quote, or when there is no discount',async()=>{
 const view=await render(<CheckoutHeader {...props} quote={undefined}/>);
 expect(view.queryByTestId('checkout-savings')).toBeNull();
 expect(view.getByText('Your order at a glance')).toBeTruthy();
 await view.rerender(<CheckoutHeader {...props} quote={{bill:{...bill,originalItemTotal:80,discountAmount:0,total:106.7}}}/>);
 expect(view.queryByTestId('checkout-savings')).toBeNull();
});
it('keeps back and wishlist actions working and omits promotional content for an empty cart',async()=>{
 const view=await render(<CheckoutHeader {...props}/>);
 await fireEvent.press(view.getByRole('button',{name:'Go back'}));
 await fireEvent.press(view.getByRole('button',{name:'Wishlist'}));
 expect(props.onBack).toHaveBeenCalledTimes(1);expect(props.onWishlist).toHaveBeenCalledTimes(1);
 await view.rerender(<CheckoutHeader {...props} hasItems={false}/>);
 expect(view.getByRole('header',{name:'Review & pay'})).toBeTruthy();
 expect(view.queryByTestId('checkout-savings')).toBeNull();
 expect(view.getByRole('button',{name:'Wishlist'})).toBeTruthy();
});
