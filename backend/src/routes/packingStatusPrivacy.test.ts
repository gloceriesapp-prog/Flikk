import { expect, it, vi } from 'vitest';
import type { Request, RequestHandler, Response } from 'express';
const mocks=vi.hoisted(()=>({ selections:[] as string[], filters:[] as unknown[][], rpc:vi.fn() }));
vi.mock('../stores/access.js',()=>({resolveStoreAccess:vi.fn(async()=>({storeId:'store',role:'owner'}))}));
vi.mock('../lib/riderDispatch.js',()=>({notifyRiderOrderPacked:vi.fn(),triggerDispatch:vi.fn(async()=>undefined)}));
vi.mock('../db/supabase.js',()=>({supabase:{
 rpc:mocks.rpc,
 from:()=>{let columns='';const chain={select:(value='*')=>{columns=value;mocks.selections.push(value);return chain;},eq:(...args:unknown[])=>{mocks.filters.push(args);return chain;},single:async()=>({data:columns.includes('packing_revision')
 ? {id:'order',status:'packed',store_item_total:100,fulfilment_store_total:90,fulfilment_commission_amount:5,item_total:1000,total:1000,order_items:[]}
 : {id:'order',store_id:'store',status:'placed',payment_method:'cod',trip_id:null,rider_id:null},error:null})};return chain;}
}}));
import { ordersRouter } from './orders.js';
import { PARTNER_ORDER_SELECT } from '../partner/orders.js';
it('Ready reselects the owned merchant projection rather than returning the full RPC billing row',async()=>{
 mocks.rpc.mockResolvedValue({data:{id:'order',store_id:'store',status:'packed',total:1000,fulfilment_pricing:{rates:{private:0.3}},fulfilment_total:800},error:null});
 const handler=ordersRouter.stack.find(layer=>layer.route?.path==='/:id/status')!.route!.stack.at(-1)!.handle as RequestHandler;
 const res={json:vi.fn()} as unknown as Response;const next=vi.fn();
 await handler({params:{id:'order'},body:{status:'packed'},user:{id:'owner',role:'store_owner'}} as unknown as Request,res,next);
 expect(next).not.toHaveBeenCalled();expect(mocks.selections).toContain(PARTNER_ORDER_SELECT);
 expect(mocks.filters).toContainEqual(['store_id','store']);
 expect(res.json).toHaveBeenCalledWith({id:'order',status:'packed',item_total:90,total:90,commission_amount:5,order_items:[],users:null,addresses:null});
});
