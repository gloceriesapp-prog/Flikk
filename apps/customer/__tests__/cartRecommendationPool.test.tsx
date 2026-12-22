import { renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCartRecommendationProducts } from '../src/screens/cart/components/useCartRecommendationProducts';
import { apiRequest } from '../src/api/client';
let mockPreview: {id:string;isAvailable:boolean}[]=[];
jest.mock('../src/api/client',()=>({apiRequest:jest.fn()}));
jest.mock('../src/api/products',()=>({mapApiProduct:(row:unknown)=>row}));
jest.mock('../src/store/useCartStore',()=>({useCartStore:(select:(state:unknown)=>unknown)=>select({items:[{id:'in-cart',productId:'in-cart',storeId:'shop'}]})}));
jest.mock('../src/store/useLocationStore',()=>({useLocationStore:(select:(state:unknown)=>unknown)=>select({location:{latitude:13.2,longitude:74.7}})}));
jest.mock('../src/screens/home/everyday-essentials/useEverydayEssentials',()=>({useEverydayEssentials:()=>({data:mockPreview})}));
beforeEach(()=>jest.clearAllMocks());
it('fills a sold-out newest-product feed from the cart store and caches the result',async()=>{
 mockPreview=[{id:'sold-out',isAvailable:false}];
 jest.mocked(apiRequest).mockResolvedValue([{id:'stocked',isAvailable:true}]);
 const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:Infinity}}});
 const wrapper=({children}:{children:React.ReactNode})=><QueryClientProvider client={client}>{children}</QueryClientProvider>;
 const view=await renderHook(()=>useCartRecommendationProducts(),{wrapper});
 await waitFor(()=>expect(view.result.current.data.some(product=>product.id==='stocked')).toBe(true));
 expect(apiRequest).toHaveBeenCalledWith('/stores/shop/products?limit=60',expect.objectContaining({auth:false}));
 await view.rerender(undefined);expect(apiRequest).toHaveBeenCalledTimes(1);
 await view.unmount();client.clear();
});
it('uses the existing preview when enough eligible products are already cached',async()=>{
 mockPreview=Array.from({length:8},(_,i)=>({id:`p${i}`,isAvailable:true}));
 const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:Infinity}}});
 const wrapper=({children}:{children:React.ReactNode})=><QueryClientProvider client={client}>{children}</QueryClientProvider>;
 const view=await renderHook(()=>useCartRecommendationProducts(),{wrapper});
 expect(view.result.current.data).toHaveLength(8);expect(apiRequest).not.toHaveBeenCalled();await view.unmount();client.clear();
});
