jest.mock('../src/api/appConfig',()=>({useCopy:()=>'Select payment method'}));
import { render, fireEvent } from '@testing-library/react-native';
import { CartPaymentBar } from '../src/screens/cart/components/CartPaymentBar';
import { CartFooterAddress } from '../src/screens/cart/components/CartFooterAddress';
import type { ApiAddress } from '../src/api/addresses';
jest.mock('../src/components/AppIcon',()=>({AppIcon:()=>null}));
jest.mock('../src/components/AppImage',()=>({AppImage:jest.requireActual('react-native').Image}));
jest.mock('../src/screens/location/selection/useAddressDistanceFix',()=>({useAddressDistanceFix:()=>null}));
jest.mock('../src/location/deviceLocation',()=>({getLiveDeviceFix:()=>null}));
it('shows only Select payment method first, then a method switcher and explicit total confirmation',async()=>{
 const onProceed=jest.fn(),onChangeMethod=jest.fn();
 const props={total:145.7,busy:false,disabled:false,onProceed,onChangeMethod};
 const view=await render(<CartPaymentBar {...props}/>);
 expect(view.queryByText('Pay with')).toBeNull();
 await fireEvent.press(view.getByRole('button',{name:'Select payment method'}));
 expect(onProceed).toHaveBeenCalledTimes(1);onProceed.mockClear();
 await view.rerender(<CartPaymentBar {...props} paymentMethod="cod"/>);
 expect(view.getByText('Cash')).toBeTruthy();
 await fireEvent.press(view.getByRole('button',{name:'Change payment method, currently Cash'}));
 expect(onChangeMethod).toHaveBeenCalledTimes(1);expect(onProceed).not.toHaveBeenCalled();
 await fireEvent.press(view.getByRole('button',{name:'Place order | ₹145.7'}));
 expect(onProceed).toHaveBeenCalledTimes(1);
});
it('cannot confirm an unknown bill or double-submit while busy',async()=>{
 const onProceed=jest.fn();
 const props={total:null,busy:false,loading:true,disabled:false,paymentMethod:'cod' as const,onProceed};
 const view=await render(<CartPaymentBar {...props}/>);
 await fireEvent.press(view.getByRole('button',{name:'Checking total…'}));expect(onProceed).not.toHaveBeenCalled();
 await view.rerender(<CartPaymentBar {...props} total={100} busy/>);
 await fireEvent.press(view.getByRole('button',{name:'Place order | ₹100'}));expect(onProceed).not.toHaveBeenCalled();
});
it('keeps the address fix action available when address checks block payment',async()=>{
 const fix=jest.fn();const view=await render(<CartPaymentBar total={100} busy={false} disabled addressPrompt="Add delivery address" onProceed={fix}/>);
 await fireEvent.press(view.getByRole('button',{name:'Add delivery address'}));expect(fix).toHaveBeenCalledTimes(1);
});
const address={id:'home',label:'Home',line1:'House 12',map_address:'Udupi',latitude:13,longitude:74} as ApiAddress;
it('shows a one-line saved address and routes Change, Complete and Add correctly',async()=>{
 const onChange=jest.fn(),onAdd=jest.fn(),onComplete=jest.fn();const props={loading:false,address,onChange,onAdd,onComplete};
 const view=await render(<CartFooterAddress {...props}/>);
 expect(view.getByText('Home – House 12, Udupi').props.numberOfLines).toBe(1);
 await fireEvent.press(view.getByRole('button',{name:'Change delivery address'}));expect(onChange).toHaveBeenCalledTimes(1);
 await view.rerender(<CartFooterAddress {...props} incomplete/>);
 await fireEvent.press(view.getByRole('button',{name:'Complete delivery address'}));expect(onComplete).toHaveBeenCalledTimes(1);
 await view.rerender(<CartFooterAddress {...props} address={null}/>);
 await fireEvent.press(view.getByRole('button',{name:'Add delivery address'}));expect(onAdd).toHaveBeenCalledTimes(1);
 await view.rerender(<CartFooterAddress {...props} address={null} loading/>);
 expect(view.queryByRole('button')).toBeNull();
});

it('keeps the selected-payment action visibly sized and coloured while disabled', async () => {
 const view = await render(<CartPaymentBar total={120} busy={false} disabled paymentMethod="cod" onProceed={jest.fn()} />);
 const button = view.getByRole('button', { name: 'Place order | ₹120' });
 expect(button).toHaveStyle({ minHeight: 52, flexGrow: 2, flexBasis: 0, backgroundColor: '#F81947', opacity: 0.5 });
 expect(button.props.accessibilityState.disabled).toBe(true);
});
