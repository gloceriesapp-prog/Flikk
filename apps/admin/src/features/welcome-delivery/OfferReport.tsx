import { rupees, when, type Report } from './types';

const cell = 'p-2';
export function OfferReport({ report }: { report: Report }) {
  const facts: [string, string][] = [
    ['Spent', report.budget === null ? `${rupees(report.spent)} (no budget set)` : `${rupees(report.spent)} of ${rupees(report.budget)}`],
    ['New customers', String(report.newCustomers)],
    ['Cost per new customer', report.costPerNewCustomer === null ? '–' : rupees(report.costPerNewCustomer)],
    ['Blocked: device already used', String(report.deviceBlocked)],
    ['Orders without a device check', String(report.unverifiedOrders)],
  ];
  return <div className="space-y-4">
    <dl className="grid gap-3 sm:grid-cols-3">{facts.map(([label, value]) => <div key={label} className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-muted">{label}</dt><dd className="text-sm font-semibold tabular-nums text-ink">{value}</dd></div>)}</dl>
    <div className="overflow-auto"><table className="w-full text-left text-sm tabular-nums">
      <caption className="mb-1 text-left text-sm font-semibold">By step</caption>
      <thead><tr>{['Step', 'Unlocked', 'Used', 'On an order now', 'Expired'].map(label => <th key={label} className={cell}>{label}</th>)}</tr></thead>
      <tbody>{report.steps.length ? report.steps.map(row => <tr key={row.step} className="border-t border-border">
        {[row.step, row.unlocked, row.used, row.reserved, row.expired].map((value, i) => <td key={i} className={cell}>{value}</td>)}</tr>)
        : <tr><td className={cell} colSpan={5}>No customer has started the offer yet.</td></tr>}</tbody>
    </table></div>
    <div className="overflow-auto"><table className="w-full text-left text-sm tabular-nums">
      <caption className="mb-1 text-left text-sm font-semibold">Devices linked to two or more phone numbers</caption>
      <thead><tr>{['Device', 'Phone numbers', 'Steps used', 'Last seen'].map(label => <th key={label} className={cell}>{label}</th>)}</tr></thead>
      <tbody>{report.sharedDevices.length ? report.sharedDevices.map(row => <tr key={`${row.kind}:${row.device}`} className="border-t border-border">
        <td className={`${cell} font-mono text-xs`}>{row.device}</td><td className={cell}>{row.phones}</td><td className={cell}>{row.rewards}</td><td className={cell}>{when(row.lastSeenAt)}</td></tr>)
        : <tr><td className={cell} colSpan={4}>None found.</td></tr>}</tbody>
    </table></div>
  </div>;
}
