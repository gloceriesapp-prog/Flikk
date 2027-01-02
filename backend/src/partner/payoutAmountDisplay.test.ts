import { expect, it } from 'vitest';
import { formatPayoutAmount, payoutReportDisplay } from '../../../apps/partner/src/screens/payouts/data';

it('shows zero with a decimal and real payouts without losing paise', () => {
  expect(formatPayoutAmount(0)).toBe('₹0.0');
  expect(formatPayoutAmount(1234)).toBe('₹1,234.0');
  expect(formatPayoutAmount(1234.56)).toBe('₹1,234.56');
  expect(formatPayoutAmount(0.05)).toBe('₹0.05');
  expect(formatPayoutAmount(-5.25)).toBe('₹-5.25');
});
it('does not misrepresent unavailable or invalid money as zero', () => {
  expect(formatPayoutAmount(NaN)).toBe('—');
  expect(formatPayoutAmount(Infinity)).toBe('—');
});

it('formats server period totals and does not show a previous tab as the new period', () => {
  const report = { period: 'today' as const, balancePaise: 575, salesPaise: 123456, paidPaise: 200,
    orderCount: 1, periodStart: '2026-12-31T18:30:00Z', periodEnd: '2026-12-31T18:45:00Z' };
  expect(payoutReportDisplay(report, 'today')).toEqual({ balance: '₹5.75', sales: '₹1,234.56', paid: '₹2.0' });
  expect(payoutReportDisplay(report, 'month')).toEqual({ balance: '—', sales: '—', paid: '—' });
  expect(payoutReportDisplay(undefined, 'today')).toEqual({ balance: '—', sales: '—', paid: '—' });
  expect(payoutReportDisplay({ ...report, balancePaise: 0, salesPaise: 0, paidPaise: 0 }, 'today'))
    .toEqual({ balance: '₹0.0', sales: '₹0.0', paid: '₹0.0' });
});
