import { beforeEach, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ payout: null as { proof_path: string } | null, signed: vi.fn() }));
vi.mock('../db/supabase.js', () => {
  const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: state.payout, error: null }) };
  return { supabase: { from: () => chain, storage: { from: () => ({ createSignedUrl: state.signed }) } } };
});
const { windowMoney, payoutProofLink } = await import('./storeLedger.js');

const STORE = '00000000-0000-4000-8000-0000000000a1';
const PAYOUT = '00000000-0000-4000-8000-0000000000b1';
beforeEach(() => { state.payout = null; state.signed.mockReset(); });

it('sums a payout window from ledger rows and frozen line money only', () => {
  const entries = [
    { id: '1', order_id: 'o1', type: 'ORDER_EARNING', amount_paise: 47435, payable_at: '2026-12-01T16:30:00Z' },
    { id: '2', order_id: 'o2', type: 'ORDER_EARNING', amount_paise: 296, payable_at: '2026-12-01T16:30:00Z' },
    { id: '3', order_id: 'o1', type: 'REFUND_REVERSAL', amount_paise: -47435, payable_at: '2026-12-02T10:00:00Z' },
    { id: '4', order_id: null, type: 'ADJUSTMENT', amount_paise: 500, payable_at: '2026-12-02T10:00:00Z' },
  ];
  const lines = [
    { order_id: 'o1', gross_paise: 30000, commission_paise: 1152, gst_on_commission_paise: 207, tcs_paise: 150, tds_paise: 30, net_paise: 28461 },
    { order_id: 'o1', gross_paise: 20000, commission_paise: 768, gst_on_commission_paise: 138, tcs_paise: 100, tds_paise: 20, net_paise: 18974 },
    { order_id: 'o2', gross_paise: 300, commission_paise: 1, gst_on_commission_paise: 0, tcs_paise: 3, tds_paise: 0, net_paise: 296 },
    // A line of an order outside the window never counts.
    { order_id: 'o9', gross_paise: 99999, commission_paise: 9, gst_on_commission_paise: 0, tcs_paise: 0, tds_paise: 0, net_paise: 99990 },
  ];
  expect(windowMoney(entries, lines)).toEqual({
    grossPaise: 50300, commissionPaise: 1921, gstPaise: 345, tcsPaise: 253, tdsPaise: 50,
    earningsPaise: 47731, adjustmentsPaise: -46935, orderCount: 2,
  });
});

it('only links a screenshot stored under the asking store', async () => {
  state.payout = { proof_path: `00000000-0000-4000-8000-0000000000a2/${PAYOUT}.jpg` };
  await expect(payoutProofLink(STORE, PAYOUT)).rejects.toMatchObject({ code: 'PAYOUT_NOT_FOUND' });
  expect(state.signed).not.toHaveBeenCalled();

  state.payout = { proof_path: `${STORE}/${PAYOUT}.jpg` };
  state.signed.mockResolvedValue({ data: { signedUrl: 'https://signed.example/proof' }, error: null });
  await expect(payoutProofLink(STORE, PAYOUT)).resolves.toBe('https://signed.example/proof');
  expect(state.signed).toHaveBeenCalledWith(`${STORE}/${PAYOUT}.jpg`, 300);
});

it('answers a missing payout as not found', async () => {
  await expect(payoutProofLink(STORE, PAYOUT)).rejects.toMatchObject({ code: 'PAYOUT_NOT_FOUND' });
});
