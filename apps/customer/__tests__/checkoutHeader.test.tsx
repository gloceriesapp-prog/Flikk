import { render, fireEvent } from '@testing-library/react-native';
import { CheckoutHeader } from '../src/screens/cart/components/CheckoutHeader';
import { etaRange } from '../src/screens/cart/etaRange';
import type { CheckoutQuote } from '../src/api/checkout';

jest.mock('../src/components/AppIcon', () => ({AppIcon:()=>null}));
const bill: CheckoutQuote['bill']={storeCount:1,itemTotal:80,originalItemTotal:100,baseDeliveryFee:20,additionalShopFee:0,deliveryFee:20,handlingFee:6.7,discountAmount:5,total:101.7};
const props={hasItems:true,quote:{bill},onBack:jest.fn(),onWishlist:jest.fn()};
beforeEach(()=>jest.clearAllMocks());
it('is a plain Checkout bar with the server-bill saving and no delivery clock',async()=>{
 const view=await render(<CheckoutHeader {...props}/>);
 expect(view.getByRole('header',{name:'Checkout'})).toBeTruthy();
 expect(view.getByText('Congrats! You saved ₹25 from this order')).toBeTruthy();
 expect(view.queryByTestId('checkout-eta-badge',{includeHiddenElements:true})).toBeNull();
});
it('does not invent savings without a matched quote, or when there is no discount',async()=>{
 const view=await render(<CheckoutHeader {...props} quote={undefined}/>);
 expect(view.queryByTestId('checkout-savings')).toBeNull();
 await view.rerender(<CheckoutHeader {...props} quote={{bill:{...bill,originalItemTotal:80,discountAmount:0,total:106.7}}}/>);
 expect(view.queryByTestId('checkout-savings')).toBeNull();
});
it('keeps back and wishlist actions working and shows no saving for an empty cart',async()=>{
 const view=await render(<CheckoutHeader {...props}/>);
 await fireEvent.press(view.getByRole('button',{name:'Go back'}));
 await fireEvent.press(view.getByRole('button',{name:'Wishlist'}));
 expect(props.onBack).toHaveBeenCalledTimes(1);expect(props.onWishlist).toHaveBeenCalledTimes(1);
 await view.rerender(<CheckoutHeader {...props} hasItems={false}/>);
 expect(view.queryByTestId('checkout-savings')).toBeNull();
 expect(view.getByRole('button',{name:'Wishlist'})).toBeTruthy();
});
it('keeps the complete slower-category range rather than shortening the delivery promise',()=>{
 expect(etaRange({min:45,max:60})).toBe('45–60');
 expect(etaRange({min:25,max:25})).toBe('25');
 expect(etaRange({min:0,max:25})).toBeUndefined();
});
