import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock('../db/supabase.js',()=>({supabase:{rpc:mocks.rpc}}));
import { readStoredWelcomeOffer, readWelcomeStatus, welcomeSession } from './service.js';
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv('WELCOME_DELIVERY_ENABLED','false');});
it('does not query promotion tables before rollout',async()=>{expect(await readWelcomeStatus('customer')).toEqual({status:'inactive',remaining:0});expect(mocks.rpc).not.toHaveBeenCalled();});
it('fails closed without breaking paid checkout when migration is missing',async()=>{
 vi.stubEnv('WELCOME_DELIVERY_ENABLED','true');mocks.rpc.mockResolvedValue({error:{code:'PGRST202'}});
 expect(await readWelcomeStatus('customer')).toEqual({status:'unavailable',remaining:0});
});
it('does not trust a client identifier as verification',async()=>{
 vi.stubEnv('WELCOME_DELIVERY_ENABLED','true');mocks.rpc.mockResolvedValue({data:{status:'verification_required',remaining:0},error:null});
 expect(welcomeSession('installation-id')).toBeUndefined();await readWelcomeStatus('customer','installation-id');
 expect(mocks.rpc).toHaveBeenCalledWith('welcome_delivery_status',{p_customer:'customer',p_session:null});
});
it('accepts authoritative phone eligibility without a device session',async()=>{
 vi.stubEnv('WELCOME_DELIVERY_ENABLED','true');
 const status={status:'eligible',remaining:3,identityMode:'phone',feeScope:'delivery_only',version:1};
 mocks.rpc.mockResolvedValue({data:status,error:null});
 expect(await readWelcomeStatus('customer')).toEqual(status);
 expect(mocks.rpc).toHaveBeenCalledWith('welcome_delivery_status',{p_customer:'customer',p_session:null});
});
it('does not advertise an offer using an older schema',async()=>{
 vi.stubEnv('WELCOME_DELIVERY_ENABLED','true');
 mocks.rpc.mockResolvedValue({data:{status:'eligible',remaining:3,version:1},error:null});
 expect(await readWelcomeStatus('customer')).toEqual({status:'unavailable',remaining:0});
});

afterEach(() => vi.unstubAllEnvs());

it('keeps paid pricing available with absent or incompatible stored offer settings', () => {
 for (const value of [undefined,null,{limit:99},{enabled:true,futurePolicy:'unknown'}]) expect(readStoredWelcomeOffer(value).enabled).toBe(false);
});
