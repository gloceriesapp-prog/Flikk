import { expect, it } from 'vitest';
import { fulfilmentBill, fulfilmentLive } from './presentation.js';
import { checklistProgress } from '../../../apps/partner/src/features/packing/checklist';
import type { PartnerOrder } from '../../../apps/partner/src/screens/orders/data';
it('overlays revised money including zero without changing stored capture',()=>{
 const stored={total:300,item_total:300,fulfilment_total:0,fulfilment_item_total:80,trips:{total:400,fulfilment_total:100}};
 expect(fulfilmentBill(stored)).toMatchObject({total:0,original_total:300,item_total:80,trips:{total:100,original_total:400}});expect(stored.total).toBe(300);
});
it('leaves legacy bills intact',()=>{expect(fulfilmentBill({total:400})).toEqual({total:400});});
it('requires all lines resolved with at least one picked',()=>{
 const order=(states:string[])=>({items:states.map(packingState=>({packingState}))}) as PartnerOrder;
 expect(checklistProgress(order(['picked','pending','unavailable'])).ready).toBe(false);
 expect(checklistProgress(order(['picked','picked','unavailable']))).toEqual({total:3,picked:2,unavailable:1,resolved:3,ready:true});
 expect(checklistProgress(order(['unavailable'])).ready).toBe(false);expect(checklistProgress(order([])).ready).toBe(false);
});

it('keeps pending item refunds live after delivery and aggregates only unsuperseded debts', () => {
 expect(fulfilmentLive({ id: 'order', fulfilment_refund_attempts: [{ status: 'processing' }] })).toEqual({ id: 'order', item_refund_pending: true });
 expect(fulfilmentLive({ fulfilment_refund_attempts: [{ status: 'completed' }] })).toEqual({ item_refund_pending: false });
 expect(fulfilmentBill({ fulfilment_refund_attempts: [{ status: 'completed', amount_paise: 8000 }, { status: 'processing', amount_paise: 2000 }, { status: 'superseded', amount_paise: 4000 }] })).toMatchObject({ item_refund: { amount: 100, status: 'processing' } });
});

it('strips frozen commission rules and staff audit IDs from customer and rider DTOs', () => {
 const publicOrder=fulfilmentBill({ total: 300, fulfilment_total: 220, fulfilment_store_total: 180, fulfilment_commission_amount: 20,
  fulfilment_pricing: { rates: { private: 0.2 } }, order_items: [{ packing_actor: 'staff-private', packing_updated_at: 'audit-time', packing_state: 'picked' }] });
 expect(publicOrder).toEqual({ total: 220, original_total: 300, order_items: [{ packing_state: 'picked' }] });
});
it('shows zero fulfilment fees on a fully cancelled revised bill while retaining original paid fees', () => {
 expect(fulfilmentBill({ status: 'cancelled', total: 320, fulfilment_total: 0, delivery_fee: 20, handling_fee: 5, tip_amount: 10 }))
 .toMatchObject({ total: 0, original_total: 320, delivery_fee: 0, original_delivery_fee: 20, handling_fee: 0, tip_amount: 0 });
});
