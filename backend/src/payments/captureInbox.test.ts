import { beforeEach, expect, it, vi } from 'vitest';
const m=vi.hoisted(()=>({upsert:vi.fn(),payment:vi.fn()}));
vi.mock('../db/supabase.js',()=>({supabase:{from:vi.fn(()=>({upsert:m.upsert}))}}));
vi.mock('./razorpayClient.js',()=>({getProviderPayment:m.payment}));
import { recordUnmatchedCapture } from './captureInbox.js';
beforeEach(()=>{vi.clearAllMocks();m.upsert.mockResolvedValue({error:null});m.payment.mockResolvedValue({id:'pay_one',order_id:'order_one',amount:3000,currency:'INR',captured:true,status:'captured',email:'not-retained@example.test',card:{number:'never-retain'}});});
it('re-fetches provider capture and durably retains only minimal evidence',async()=>{
 await recordUnmatchedCapture('pay_one','order_one');
 expect(m.upsert).toHaveBeenCalledWith({payment_id:'pay_one',provider_order_id:'order_one',amount_paise:3000,currency:'INR',source:'webhook',state:'unmatched',reason:'checkout_missing'},{onConflict:'payment_id',ignoreDuplicates:true});
 expect(JSON.stringify(m.upsert.mock.calls)).not.toMatch(/email|card|never-retain/);
});
it('does not acknowledge evidence storage failure',async()=>{m.upsert.mockResolvedValue({error:new Error('db unavailable')});await expect(recordUnmatchedCapture('pay_one','order_one')).rejects.toThrow('db unavailable');});
it('rejects a different provider order or merely authorized payment',async()=>{m.payment.mockResolvedValue({id:'pay_one',order_id:'order_other',captured:true,status:'captured'});await expect(recordUnmatchedCapture('pay_one','order_one')).rejects.toMatchObject({code:'PAYMENT_REVIEW_REQUIRED'});expect(m.upsert).not.toHaveBeenCalled();});
it('rejects authorized money before recording a capture',async()=>{m.payment.mockResolvedValue({id:'pay_one',order_id:'order_one',amount:3000,currency:'INR',captured:false,status:'authorized'});await expect(recordUnmatchedCapture('pay_one','order_one')).rejects.toMatchObject({code:'PAYMENT_REVIEW_REQUIRED'});expect(m.upsert).not.toHaveBeenCalled();});
