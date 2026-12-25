import type { Quote } from './types';
export const money = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(amount);
export function Bill({ quote }: { quote: Pick<Quote, 'bill' | 'minimumOrder'> }) {
  const bill = quote.bill;
  const row = (title: string, value: number, original?: number, free?: boolean) => (
    <div className="web-bill-row">
      <span>{title}</span>
      <span>
        {original != null && original > value && <del>{money(original)}</del>}
        <strong>{free && value === 0 ? 'FREE' : money(value)}</strong>
      </span>
    </div>
  );
  return (
    <section className="web-panel">
      <h2>Bill details</h2>
      {row('Item total', bill.itemTotal, bill.originalItemTotal)}
      {row(
        'Delivery fee',
        bill.deliveryFee,
        bill.originalBaseDeliveryFee,
        bill.deliveryFeeShowFree,
      )}
      {row('Handling fee', bill.handlingFee, bill.originalHandlingFee, bill.handlingFeeShowFree)}
      {bill.discountAmount > 0 && row('Coupon savings', -bill.discountAmount)}
      <div className="web-bill-row web-bill-total">
        <span>To Pay</span>
        <strong>{money(bill.total)}</strong>
      </div>
      {quote.minimumOrder && quote.minimumOrder.shortfall > 0 && (
        <p className="web-error">
          Add {money(quote.minimumOrder.shortfall)} more to reach the{' '}
          {money(quote.minimumOrder.value)} minimum.
        </p>
      )}
      <small>Includes applicable taxes. Final prices are confirmed before ordering.</small>
    </section>
  );
}
