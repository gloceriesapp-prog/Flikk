import { beforeEach, expect, it, vi } from 'vitest';
const m=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock('../db/supabase.js',()=>({supabase:{rpc:m.rpc}}));
import { paymentAdmission } from './paymentAdmission.js';
beforeEach(()=>{m.rpc.mockReset().mockResolvedValue({data:0,error:null});});
async function run(){const next=vi.fn(),res={set:vi.fn()};await paymentAdmission({user:{id:'customer'},ip:'127.0.0.1'} as never,res as never,next);return{next,res};}
it('uses durable hashed account and IP budgets',async()=>{const{next}=await run();expect(next).toHaveBeenCalledWith();expect(m.rpc.mock.calls[0][1].p_buckets).toEqual([{key:expect.stringMatching(/^[a-f0-9]{64}$/),limit:30},{key:expect.stringMatching(/^[a-f0-9]{64}$/),limit:120}]);});
it('enforces shared Retry-After rather than accepting another payment',async()=>{m.rpc.mockResolvedValue({data:30,error:null});const{next,res}=await run();expect(res.set).toHaveBeenCalledWith('Retry-After','30');expect(next).toHaveBeenCalledWith(expect.objectContaining({status:429}));});
it('fails closed on an unavailable quota store',async()=>{m.rpc.mockResolvedValue({data:null,error:new Error('offline')});const{next}=await run();expect(next).toHaveBeenCalledWith(expect.objectContaining({code:'PAYMENT_ADMISSION_UNAVAILABLE'}));});
