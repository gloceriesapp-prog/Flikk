import { formatRupees, type Bill } from "@/lib/pricing";

function Row({ label, value, strike, note, free }: { label: string; value: number; strike?: number | null; note?: string; free?: boolean }) {
  return (
    <div className="py-1.5">
      <div className="flex justify-between text-[13px]">
        <span className="text-ink-2">{label}</span>
        <span className="flex gap-1.5">
          {strike != null && strike > value && <s className="text-ink-4">{formatRupees(strike)}</s>}
          <span className={free ? "font-semibold text-success" : ""}>{free ? "FREE" : formatRupees(value)}</span>
        </span>
      </div>
      {note && <p className="mt-0.5 text-[11px] text-ink-3">{note}</p>}
    </div>
  );
}

export function BillDetails({ bill }: { bill: Bill }) {
  return (
    <section className="rounded-2xl bg-white p-4" aria-label="Bill details">
      <h2 className="mb-1 text-[12px] font-bold tracking-[0.08em] text-ink-3">BILL DETAILS</h2>
      <Row label="Item total" value={bill.itemTotal} strike={bill.mrpTotal} />
      <Row
        label="Delivery fee"
        value={bill.deliveryFee}
        free={bill.deliveryFee === 0}
        note={bill.amountToFreeDelivery ? `Add items worth ${formatRupees(bill.amountToFreeDelivery)} for free delivery` : undefined}
      />
      <Row label="Handling fee" value={bill.handlingFee} strike={bill.handlingFeeStrike} />
      <div className="mt-2 flex justify-between border-t border-dashed border-line pt-3 text-[15px] font-bold">
        <span>To pay</span>
        <span>{formatRupees(bill.toPay)}</span>
      </div>
      <p className="mt-2 text-[11px] text-ink-3">Final amount is confirmed at checkout for your exact address.</p>
    </section>
  );
}
