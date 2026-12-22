import { afterEach, expect, it, vi } from 'vitest';
import { createApiClient } from '../../../packages/shared/src/auth/client';
afterEach(()=>vi.unstubAllGlobals());
it('retains device proof on an auth retry and prevents custom headers replacing authentication',async()=>{
 const fetchMock=vi.fn().mockResolvedValueOnce({status:401,ok:false,json:async()=>({})}).mockResolvedValueOnce({status:200,ok:true,json:async()=>({ok:true})});
 vi.stubGlobal('fetch',fetchMock);
 const client=createApiClient({baseUrl:'https://api.example.test',getAccessToken:()=> 'old-session',refresh:async()=> 'new-session',getRequestHeaders:()=>({'X-Welcome-Device':'proof-session',Authorization:'untrusted'})});
 await client.apiRequest('/checkout/quote',{method:'POST',body:{items:[]}});
 expect(fetchMock.mock.calls[0][1].headers).toMatchObject({'X-Welcome-Device':'proof-session',Authorization:'Bearer old-session'});
 expect(fetchMock.mock.calls[1][1].headers).toMatchObject({'X-Welcome-Device':'proof-session',Authorization:'Bearer new-session'});
});
