// Store-ledger payout reads: server amounts use integer paise in reports
// and legacy rupee fields in payout history. No money is calculated here.

import { createPayoutAccountApi, type PayoutRowStatus } from '@gloceries/shared';
import { apiRequest } from './client';

export type PayoutStatus = PayoutRowStatus;

export type PayoutPeriod = 'today' | 'week' | 'month' | 'all';
export interface PayoutEarningsReport {
  period: PayoutPeriod;
  balancePaise: number;
  salesPaise: number;
  paidPaise: number;
  orderCount: number;
  periodStart: string | null;
  periodEnd: string;
}
export function fetchPayoutEarnings(period: PayoutPeriod): Promise<PayoutEarningsReport> {
  return apiRequest(`/partner/earnings/summary?period=${period}`);
}

export interface ApiPayout {
  id: string;
  store_id: string;
  week_start: string; // IST calendar date, "YYYY-MM-DD"
  week_end: string;
  gross_amount: number;
  commission_deducted: number;
  net_payout: number;
  status: PayoutStatus;
  paid_at: string | null;
  order_count: number;
  // backend/PAYOUTS.md: bank reference the founder entered on "Mark paid",
  // shown so the owner can match it in their bank statement.
  utr?: string | null;
  payment_note?: string | null;
  paymentMode?: 'upi' | 'bank_transfer' | null;
  paidAt?: string | null;
  // Store ledger (backend migration 20261205100000): a paid row has a payment
  // screenshot the owner can open; the pending row says when it is due.
  proofAvailable?: boolean;
  dueBy?: string | null;
}

// A five-minute link to the payment screenshot of one paid payout.
export function fetchPayoutProof(payoutId: string): Promise<{ url: string }> {
  return apiRequest(`/partner/payouts/${payoutId}/proof`);
}

export function fetchPayouts(): Promise<ApiPayout[]> {
  return apiRequest('/partner/payouts');
}

export interface ApiPayoutOrder {
  orderNumber: string;
  deliveredAt: string;
  grossAmount: number;
  commissionAmount: number;
  netAmount: number;
  // 0-1 rate this order was charged (backend derives it from the order's own
  // amounts). Absent on older backends and sample rows.
  commissionRate?: number;
  // Tax deductions frozen on the order's lines (store ledger), in paise.
  // Absent on older backends; 0 until the platform's rates are set.
  gstOnCommissionPaise?: number;
  tcsPaise?: number;
  tdsPaise?: number;
}

// GET /partner/commission — what new orders at this store are charged:
// the store's own rate set by Gloceries (isStoreOverride, migration 115), or
// each product's category rate, with commissionRate for a category without
// one. capPerOrder caps one order's commission in rupees. categoryRates and
// capPerOrder are absent on older backends (one flat commissionRate then).
export interface PartnerCommission {
  commissionRate: number;
  isStoreOverride: boolean;
  capPerOrder?: number | null;
  categoryRates?: { category: string; commissionRate: number }[];
}

export interface CommissionRateGroup {
  rate: number;
  categories: string[];
}

// Categories that share a rate, lowest rate first, for the rate card.
export function groupCommissionRates(rates: { category: string; commissionRate: number }[]): CommissionRateGroup[] {
  const groups = new Map<number, string[]>();
  for (const { category, commissionRate } of rates) groups.set(commissionRate, [...(groups.get(commissionRate) ?? []), category]);
  return [...groups.entries()].sort(([a], [b]) => a - b).map(([rate, categories]) => ({ rate, categories }));
}

// Shared so PayoutsScreen's useQuery and the foreground/focused refresh
// (features/foreground-refresh) agree on the exact key to read/invalidate —
// a drifting literal here would silently refetch nothing.
export const COMMISSION_QUERY_KEY = ['partner-commission'] as const;

export function fetchCommission(): Promise<PartnerCommission> {
  return apiRequest('/partner/commission');
}

// 0.06 -> "6%", 0.045 -> "4.5%".
export function formatCommissionPercent(rate: number): string {
  return `${Math.round(rate * 10000) / 100}%`;
}

export function fetchPayoutOrders(payoutId: string): Promise<ApiPayoutOrder[]> {
  return apiRequest(`/partner/payouts/${payoutId}/orders`);
}

export interface PayoutPage { items: ApiPayout[]; nextCursor: string | null }
export function fetchPayoutPage(cursor?: string): Promise<PayoutPage> {
  return apiRequest(`/partner/payouts?page=1${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
}
export function fetchPayoutOrderPage(payoutId: string, cursor?: string): Promise<{ items: ApiPayoutOrder[]; nextCursor: string | null; summary: { netTotal: number; orderCount: number } }> {
  return apiRequest(`/partner/payouts/${payoutId}/orders?page=1${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
}

// GET/PUT /partner/payout-account (backend/PAYOUTS.md). Manual weekly
// payouts — saving details never contacts a bank; the founder confirms the
// payee name when sending the first payout.
export const PAYOUT_ACCOUNT_QUERY_KEY = ['payoutAccount'] as const;
export const { fetchPayoutAccount, savePayoutAccount } = createPayoutAccountApi(apiRequest, '/partner');

export interface UpiValidationResult { upiId: string; valid: boolean; registeredName: string | null }
export function validatePayoutUpi(upiId: string): Promise<UpiValidationResult> {
  return apiRequest('/partner/payout-account/validate-upi', { method: 'POST', body: { upiId } });
}

// Cancelled cheque / passbook photo — private store-documents bucket, object
// PATH out (never a public URL), sent back as PUT's proofPath.
export function uploadPayoutProof(base64: string): Promise<{ path: string }> {
  return uploadStoreDocument(base64, 'payout-proof');
}

// Generalized private-document upload — same endpoint/bucket as the payout
// proof above, just parameterized by `kind`. Returns an object PATH (never a
// public URL); onboarding carries these as path strings, exactly like proofPath.
export function uploadStoreDocument(
  base64: string,
  kind: 'profile' | 'store' | 'payout-proof',
): Promise<{ path: string }> {
  return apiRequest('/partner/store-document-photo', { method: 'POST', body: { base64, kind } });
}
