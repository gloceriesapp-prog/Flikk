import { fireEvent, render } from '@testing-library/react-native';
import { ForgotToAddSection } from '../src/screens/cart/components/ForgotToAddSection';
jest.mock('../src/screens/cart/components/ForgotToAddModal',()=>({ForgotToAddModal:({visible}:{visible:boolean})=>{const {Text}=jest.requireActual('react-native');return visible?<Text>All recommendations</Text>:null;}}));
let mockCatalog: {id:string;name:string;isAvailable?:boolean;availableQuantity?:number;unavailableReason?:string}[]=[];
jest.mock('../src/screens/cart/components/useCartRecommendationProducts',()=>({useCartRecommendationProducts:()=>({data:mockCatalog})}));
jest.mock('../src/screens/home/products/ProductCard',()=>({ProductCard:({product,cartPreview}:{product:{id:string};cartPreview:boolean})=>{const {Text}=jest.requireActual('react-native');return <Text>{product.id}:{cartPreview?'cart':'default'}</Text>;}}));
it('shows six unique recommendations, excludes cart products and rotates the cached pool',async()=>{
 mockCatalog=Array.from({length:9},(_,i)=>({id:`p${i}`,name:`Product ${i}`,isAvailable:true}));mockCatalog.push(mockCatalog[0]);
 const view=await render(<ForgotToAddSection cartItemIds={['p0']}/>);
 expect(view.queryByText('p0:cart')).toBeNull();expect(view.getByText('p1:cart')).toBeTruthy();expect(view.getByText('p6:cart')).toBeTruthy();expect(view.queryByText('p7:cart')).toBeNull();
 await fireEvent.press(view.getByRole('button',{name:'Show other picks'}));
 expect(view.getByText('p7:cart')).toBeTruthy();expect(view.getByText('p8:cart')).toBeTruthy();
 await fireEvent.press(view.getByRole('button',{name:'Browse more'}));expect(view.getByText('All recommendations')).toBeTruthy();
});
it('hides refresh when every available candidate is already displayed',async()=>{
 mockCatalog=[{id:'only',name:'Only product',isAvailable:true}];
 const view=await render(<ForgotToAddSection cartItemIds={[]}/>);
 expect(view.getByText('only:cart')).toBeTruthy();expect(view.queryByRole('button',{name:'Show other picks'})).toBeNull();
 await view.rerender(<ForgotToAddSection cartItemIds={['only']}/>);expect(view.getByText('only:cart')).toBeTruthy();
 await view.unmount();
 const reopened=await render(<ForgotToAddSection cartItemIds={['only']}/>);expect(reopened.queryByText('A few more good picks')).toBeNull();
});

it('replaces sold-out and unconfirmed products with in-stock recommendations', async () => {
 mockCatalog=[{id:'sold',name:'Sold out',isAvailable:false},{id:'zero',name:'Zero stock',isAvailable:true,availableQuantity:0},{id:'unknown',name:'Unknown',unavailableReason:'stock_unconfirmed'},{id:'stocked',name:'In stock',isAvailable:true,availableQuantity:3}];
 const view=await render(<ForgotToAddSection cartItemIds={[]}/>);
 expect(view.getByText('stocked:cart')).toBeTruthy();
 expect(view.queryByText('sold:cart')).toBeNull();expect(view.queryByText('zero:cart')).toBeNull();expect(view.queryByText('unknown:cart')).toBeNull();
});
