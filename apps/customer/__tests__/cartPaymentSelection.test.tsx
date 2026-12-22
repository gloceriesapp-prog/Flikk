import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PaymentMethodScreen } from '../src/screens/payment-method/PaymentMethodScreen';
import { selectPaymentPreference } from '../src/api/payments';
jest.mock('react-native-keyboard-controller',()=>({KeyboardAwareScrollView:jest.requireActual('react-native').ScrollView}));
jest.mock('../src/api/payments',()=>({fetchPaymentPreference:jest.fn(async()=>({method:null})),selectPaymentPreference:jest.fn(async()=>({method:'cod'}))}));
jest.mock('../src/payments/usePaymentAvailability',()=>({usePaymentAvailability:()=>({allowed:{cod:true,online:true},directUpiAvailable:true,loaded:true})}));
jest.mock('../src/payments/useInstalledUpiApps',()=>({useInstalledUpiApps:()=>({apps:[],loading:false,retry:jest.fn()})}));
jest.mock('../src/payments/UpiDiscoveryStatus',()=>({UpiDiscoveryStatus:()=>null}));
jest.mock('../src/store/useAuthStore',()=>({useAuthStore:(selector: (state: unknown)=>unknown)=>selector({customerId:'customer'})}));
jest.mock('../src/screens/payment-method/RecoveredPaymentMethods',()=>({RecoveredPaymentMethods:()=>{const {Text}=jest.requireActual('react-native');return <Text>Recovery flow</Text>;}}));
jest.mock('../src/components/AccountPageHeader',()=>({AccountPageHeader:()=>null}));
jest.mock('../src/screens/payment-method/components/PaymentMethodList',()=>({PaymentMethodList:({onSelect,onWalletSelect}:{onSelect:(method:string)=>void;onWalletSelect:(method:string,contact:string)=>void})=>{
 const {Button,View}=jest.requireActual('react-native');return <View>{['cod','card','upi_app:gpay','netbanking'].map(method=><Button key={method} title={method} onPress={()=>onSelect(method)}/>)}<Button title="wallet" onPress={()=>onWalletSelect('wallet:mobikwik','9999999999')}/></View>;
}}));
jest.mock('../src/screens/payment-method/components/NetbankingBankPicker',()=>({NetbankingBankPicker:({visible,onSelect}:{visible:boolean;onSelect:(bank:unknown)=>void})=>{const {Button}=jest.requireActual('react-native');return visible?<Button title="HDFC Bank" onPress={()=>onSelect({code:'HDFC',name:'HDFC Bank'})}/>:null;}}));
function setup(params:Record<string,unknown>={}){
 const navigation={popTo:jest.fn(),goBack:jest.fn(),navigate:jest.fn()};
 const props={navigation,route:{params:{selectedMethod:null,...params}}} as unknown as Parameters<typeof PaymentMethodScreen>[0];
 return {navigation,client:new QueryClient({defaultOptions:{queries:{retry:false,gcTime:Infinity}}}),props};
}
beforeEach(()=>jest.clearAllMocks());
it.each(['cod','card','upi_app:gpay'])('returns %s to cart without an order-start intent, once only',async method=>{
 const {navigation,client,props}=setup();const view=await render(<QueryClientProvider client={client}><PaymentMethodScreen {...props}/></QueryClientProvider>);
 await fireEvent.press(view.getByText(method));await fireEvent.press(view.getByText(method));
 expect(navigation.popTo).toHaveBeenCalledTimes(1);
 expect(navigation.popTo).toHaveBeenCalledWith('Cart',{selectedPaymentMethod:method,selectedNetbankingBank:undefined,selectedWallet:undefined},{merge:true});
 expect(selectPaymentPreference).not.toHaveBeenCalled();client.clear();
});
it('waits for the bank selection and returns it without paying',async()=>{
 const {navigation,client,props}=setup();const view=await render(<QueryClientProvider client={client}><PaymentMethodScreen {...props}/></QueryClientProvider>);
 await fireEvent.press(view.getByText('netbanking'));expect(navigation.popTo).not.toHaveBeenCalled();
 await fireEvent.press(view.getByText('HDFC Bank'));
 expect(navigation.popTo).toHaveBeenCalledWith('Cart',{selectedPaymentMethod:'netbanking',selectedNetbankingBank:{code:'HDFC',name:'HDFC Bank'},selectedWallet:undefined},{merge:true});client.clear();
});
it('returns the wallet contact to cart for later confirmation',async()=>{
 const {navigation,client,props}=setup();const view=await render(<QueryClientProvider client={client}><PaymentMethodScreen {...props}/></QueryClientProvider>);
 await fireEvent.press(view.getByText('wallet'));
 expect(navigation.popTo).toHaveBeenCalledWith('Cart',{selectedPaymentMethod:'wallet:mobikwik',selectedNetbankingBank:undefined,selectedWallet:{method:'wallet:mobikwik',contact:'9999999999'}},{merge:true});client.clear();
});
it('preserves profile preference saving',async()=>{
 const {navigation,client,props}=setup({source:'profile'});const view=await render(<QueryClientProvider client={client}><PaymentMethodScreen {...props}/></QueryClientProvider>);
 await fireEvent.press(view.getByText('cod'));await waitFor(()=>expect(navigation.goBack).toHaveBeenCalled());expect(selectPaymentPreference).toHaveBeenCalledWith('cod');expect(navigation.popTo).not.toHaveBeenCalled();client.clear();
});
it('keeps recovery separate from new cart selection',async()=>{
 const {navigation,client,props}=setup({recoveryTarget:{orderId:'existing'}});const view=await render(<QueryClientProvider client={client}><PaymentMethodScreen {...props}/></QueryClientProvider>);
 expect(view.getByText('Recovery flow')).toBeTruthy();expect(view.queryByText('cod')).toBeNull();expect(navigation.popTo).not.toHaveBeenCalled();client.clear();
});
