// Read-only display shapes for server-calculated store-ledger payouts and
// period reporting. Weekly-named date fields are legacy compatibility;
// balances and report totals are never derived from paginated rows here.

import { colors } from '../../theme/tokens';
import type { ApiPayout, PayoutStatus, PayoutEarningsReport, PayoutPeriod } from '../../api/payouts';

export type { PayoutStatus };

// Display only: keep paise precision and never turn an invalid amount into zero.
export function formatPayoutAmount(amount: number): string {
  if (!Number.isFinite(amount)) return '—';
  return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 2 })}`;
}

export const PAYOUT_PERIOD_OPTIONS: { value: PayoutPeriod; label: string; caption: string }[] = [
  { value: 'today', label: 'Today’s sales', caption: 'Today' },
  { value: 'week', label: 'Weekly', caption: 'This week' },
  { value: 'month', label: 'Monthly', caption: 'This month' },
  { value: 'all', label: 'All time', caption: 'All time' },
];

// Only unit conversion/formatting. Missing or previous-period data is not zero.
export function payoutReportDisplay(report: PayoutEarningsReport | undefined, period: PayoutPeriod) {
  if (!report || report.period !== period) return { balance: '—', sales: '—', paid: '—' };
  return { balance: formatPayoutAmount(report.balancePaise / 100),
    sales: formatPayoutAmount(report.salesPaise / 100), paid: formatPayoutAmount(report.paidPaise / 100) };
}

export interface WeeklyPayout {
  id: string;
  weekLabel: string;
  orderCount: number;
  grossAmount: number;
  commissionAmount: number;
  netAmount: number;
  status: PayoutStatus;
  paidAt: string | null;
  // Bank reference (UTR) the founder recorded when marking this paid —
  // null until paid. Shown with a copy button to match a bank statement.
  utr: string | null;
  paymentNote?: string | null;
  proofAvailable: boolean;
  dueBy: string | null;
}

// "YYYY-MM-DD" (a plain Postgres `date`, no time/timezone component) is
// parsed as UTC midnight by `new Date(...)` — fine here since this only
// ever feeds a date-only display label, never a real instant comparison.
function formatDateOnly(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

function weekLabel(weekStart: string, weekEnd: string): string {
  // week_end is exclusive (weeklyPayouts.ts's own note) — the real last
  // day this settlement covers is the day before it, not week_end itself.
  const lastDay = new Date(`${weekEnd}T00:00:00Z`);
  lastDay.setUTCDate(lastDay.getUTCDate() - 1);
  const endLabel = lastDay.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  // Daily payouts cover one day: show it once.
  const startLabel = formatDateOnly(weekStart);
  return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;
}

export function toWeeklyPayout(row: ApiPayout): WeeklyPayout {
  return {
    id: row.id,
    weekLabel: weekLabel(row.week_start, row.week_end),
    orderCount: row.order_count,
    grossAmount: row.gross_amount,
    commissionAmount: row.commission_deducted,
    netAmount: row.net_payout,
    status: row.status,
    paidAt: row.paidAt ?? row.paid_at,
    utr: row.utr ?? null,
    paymentNote: row.payment_note ?? null,
    proofAvailable: row.proofAvailable === true,
    dueBy: row.dueBy ?? null,
  };
}

export interface PayoutStatusPresentation {
  label: string;
  color: string;
  bgClassName: string;
  // blocked/failed only — what went wrong, shown with an
  // "Update payout details" CTA.
  problem?: string;
}

function formatPaidDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

// One mapping used by both the hero card and every history row. Payouts
// are sent by hand daily, within 1.5 hours after the shop closes —
// 'pending' means waiting to be sent, not stuck.
export function payoutStatusPresentation(payout: Pick<WeeklyPayout, 'status' | 'paidAt'>): PayoutStatusPresentation {
  switch (payout.status) {
    case 'paid':
      return { label: payout.paidAt ? `Paid on ${formatPaidDate(payout.paidAt)}` : 'Paid', color: colors.limeDeep, bgClassName: 'bg-lime-soft' };
    case 'pending':
      return { label: 'Paid after your shop closes', color: colors.gold, bgClassName: 'bg-gold/15' };
    case 'blocked':
      return { label: 'Action needed', color: colors.danger, bgClassName: 'bg-danger/15', problem: 'We can’t send this payout until you add valid payout details.' };
    case 'failed':
      return { label: 'Payment failed', color: colors.danger, bgClassName: 'bg-danger/15', problem: 'This payout didn’t go through. Check your payout details so we can resend it.' };
  }
}
