const mockSend=jest.fn();
let mockPin:{latitude:number;longitude:number}|null={latitude:13.2,longitude:74.7};
jest.mock('@gloceries/shared',()=>({
 ApiError:class extends Error{status:number;code:string;constructor(status:number,code:string,message:string){super(message);this.status=status;this.code=code;}},
 createApiClient:()=>({apiRequest:(path:string,options:unknown)=>mockSend(path,options)}),
}));
jest.mock('../src/api/baseUrl',()=>({API_BASE_URL:'http://localhost:4000'}));
jest.mock('../src/store/useAuthStore',()=>({useAuthStore:{getState:()=>({sessionEpoch:1,accessToken:null,refreshToken:null})}}));
jest.mock('../src/store/useLocationStore',()=>({useLocationStore:{getState:()=>({location:mockPin})}}));
jest.mock('../src/features/language/store',()=>({useLanguageStore:{getState:()=>({locale:'en'})}}));
jest.mock('../src/features/welcome-offer/deviceKey',()=>({welcomeDeviceKey:async()=>undefined}));
jest.mock('../src/components/media/browseDiagnostics',()=>({trackBrowseRequest:()=>undefined}));
jest.mock('../src/network/online',()=>({onlineStore:{setOnline:jest.fn()}}));
import {apiRequest} from '../src/api/client';
beforeEach(()=>{mockPin={latitude:13.2,longitude:74.7};mockSend.mockReset().mockResolvedValue([]);});
it('sends the delivery pin when requesting category sidebars',async()=>{
 await apiRequest('/categories/80000000-0000-4000-8000-000000000001/subcategories',{auth:false});
 expect(mockSend.mock.calls[0][0]).toBe('/categories/80000000-0000-4000-8000-000000000001/subcategories?lat=13.2&lng=74.7');
});
it('preserves existing sidebar query parameters when adding the pin',async()=>{
 await apiRequest('/categories/80000000-0000-4000-8000-000000000001/subcategories?refresh=1',{auth:false});
 expect(mockSend.mock.calls[0][0]).toContain('?refresh=1&lat=13.2&lng=74.7');
});
it('rejects a sidebar response for an address the shopper has left',async()=>{
 mockSend.mockImplementation(async()=>{mockPin={latitude:14,longitude:75};return [];});
 await expect(apiRequest('/categories/80000000-0000-4000-8000-000000000001/subcategories',{auth:false})).rejects.toMatchObject({code:'LOCATION_CHANGED'});
});
it('keeps the global category directory unscoped',async()=>{
 await apiRequest('/categories',{auth:false});expect(mockSend.mock.calls[0][0]).toBe('/categories');
});
