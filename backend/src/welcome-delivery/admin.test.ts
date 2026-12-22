import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({ authenticated: true, rpc: vi.fn(), from: vi.fn() }));
vi.mock('@/lib/auth/requireAdmin',()=>({ requireAdmin: async()=>mocks.authenticated ? { actor:{ email:'admin@example.test' },denied:null } : { actor:null,denied:new Response(null,{status:401}) } }));
vi.mock('@/lib/supabase/admin',()=>({supabaseAdmin:{rpc:mocks.rpc,from:mocks.from}}));
import { GET,PATCH,POST } from '../../../apps/admin/src/app/api/welcome-delivery/route';
import { DEFAULT_WELCOME_OFFER } from '../../../packages/welcome-delivery/config.cjs';
const request=(value:unknown)=>new Request('http://localhost/api/welcome-delivery',{method:'PATCH',body:JSON.stringify(value)});
beforeEach(()=>{vi.clearAllMocks();mocks.authenticated=true;vi.stubEnv('WELCOME_DELIVERY_ACTIVATION_READY','false');});
it('requires Admin auth on reads, updates and corrections',async()=>{
 mocks.authenticated=false;
 expect((await GET(new Request('http://localhost/api/welcome-delivery'))).status).toBe(401);
 expect((await PATCH(request({}))).status).toBe(401);
 expect((await POST(request({}))).status).toBe(401);
 expect(mocks.rpc).not.toHaveBeenCalled();expect(mocks.from).not.toHaveBeenCalled();
});
it('blocks activation before phone-only database/backend rollout checks',async()=>{
 const response=await PATCH(request({config:{...DEFAULT_WELCOME_OFFER,enabled:true},reason:'Test activation'}));
 expect(response.status).toBe(400);expect(mocks.rpc).not.toHaveBeenCalled();
});
it('supports phone-only activation without a device setting after rollout checks',async()=>{
 vi.stubEnv('WELCOME_DELIVERY_ACTIVATION_READY','true');
 const config={...DEFAULT_WELCOME_OFFER,enabled:true};
 mocks.rpc.mockResolvedValue({data:{...config,version:2},error:null});
 expect((await PATCH(request({config,reason:'Enable verified phone offer'}))).status).toBe(200);
 expect(mocks.rpc).toHaveBeenCalledWith('save_welcome_delivery_offer',expect.objectContaining({p_config:config}));
});
it('saves through audited optimistic configuration RPC only',async()=>{
 mocks.rpc.mockResolvedValue({data:{...DEFAULT_WELCOME_OFFER,version:2},error:null});
 const response=await PATCH(request({config:DEFAULT_WELCOME_OFFER,reason:'Prepare initial campaign'}));
 expect(response.status).toBe(200);expect(mocks.rpc).toHaveBeenCalledWith('save_welcome_delivery_offer',expect.objectContaining({p_expected_version:1,p_actor:'admin@example.test'}));
});
it('rejects counter resets, unsupported limits and missing reasons',async()=>{
 for(const config of [{...DEFAULT_WELCOME_OFFER,limit:9},{...DEFAULT_WELCOME_OFFER,reset:true}]) expect((await PATCH(request({config,reason:'Invalid configuration test'}))).status).toBe(400);
 expect((await PATCH(request({config:DEFAULT_WELCOME_OFFER,reason:''}))).status).toBe(400);
 expect(mocks.rpc).not.toHaveBeenCalled();
});
it('returns a conflict when another Admin changed the config',async()=>{
 mocks.rpc.mockResolvedValue({error:{code:'P0421',message:'private details'}});
 const response=await PATCH(request({config:DEFAULT_WELCOME_OFFER,reason:'Review campaign settings'}));
 expect(response.status).toBe(409);expect(JSON.stringify(await response.json())).not.toContain('private details');
});

afterEach(() => vi.unstubAllEnvs());
