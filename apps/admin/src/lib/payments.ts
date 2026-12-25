// Admin Payments page: shapes returned by the SQL functions of migration
// 20261225100000. Every sum is done in Postgres; this only names, masks and
// formats. Amounts are integer paise.
import { formatRupees } from './format';

export interface PaymentOverview {
  onlinePaise: number; onlineCount: number; cashPaise: number; cashPendingPaise: number;
  refundedPaise: number; feePaise: number; taxPaise: number; expectedPaise: number;
  unsyncedCount: number; unsyncedPaise: number; reviewCount: number;
  lastSyncedAt: string | null; syncDueAt: string | null;
}
export interface CustomerPaymentRow {
  customerId: string; name: string | null; phone: string | null; orders: number;
  onlinePaise: number; cashPaise: number; refundedPaise: number; netPaise: number; lastAt: string;
}
export interface TransactionRow {
  kind: 'order' | 'trip' | 'unattached'; reference: string | null; customerId: string | null;
  name: string | null; phone: string | null; at: string; method: string; status: string | null;
  onlinePaise: number; cashPaise: number; cashPendingPaise: number; refundedPaise: number;
  feePaise: number | null; paymentId: string | null; synced: boolean; review: boolean;
}
export interface Page<T> { total: number; rows: T[] }

export const rupees = (paise: number) => formatRupees(paise / 100);

const METHODS: Record<string, string> = { cod: 'Cash', upi: 'UPI', card: 'Card', netbanking: 'Netbanking', wallet: 'Wallet', emi: 'EMI', online: 'Online' };
export const methodLabel = (method: string) => METHODS[method] ?? method;

export function transactionState(row: TransactionRow): string {
  if (row.review || row.kind === 'unattached') return 'Needs review';
  if (row.cashPendingPaise > 0) return 'Cash due';
  if (row.refundedPaise > 0) return 'Refunded';
  if (row.cashPaise > 0) return 'Cash collected';
  if (row.onlinePaise > 0) return row.synced ? 'Paid' : 'Paid · fee not synced';
  return row.status === 'cancelled' ? 'Cancelled · not charged' : 'No money taken';
}

// Quoted, and a leading = + - @ is neutralised so a name cannot run as a
// spreadsheet formula.
const cell = (value: string | number | null) => {
  const text = value === null ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function transactionsCsv(rows: TransactionRow[]): string {
  const header = ['Date', 'Order', 'Customer', 'Phone', 'Method', 'Online', 'Cash', 'Cash due', 'Refunded', 'Razorpay fee', 'Razorpay ID', 'State'];
  const amount = (paise: number | null) => (paise === null ? '' : (paise / 100).toFixed(2));
  return [header, ...rows.map((r) => [r.at, r.reference, r.name, r.phone, methodLabel(r.method), amount(r.onlinePaise),
    amount(r.cashPaise), amount(r.cashPendingPaise), amount(r.refundedPaise), amount(r.feePaise), r.paymentId, transactionState(r)])]
    .map((line) => line.map(cell).join(',')).join('\n');
}
