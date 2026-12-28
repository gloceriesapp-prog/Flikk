'use client';

// Fish delivery type (products.slot_delivery). "Within 90 min" fish keep
// quick delivery and get their time from the category window (Settings →
// delivery windows); the other two let or make the customer pick a time slot
// in the cart, and then the whole cart comes together at that time.
const OPTIONS = [
  { value: 'none', label: 'Quick delivery', hint: 'Delivered now, in the category’s delivery time (e.g. within 90 min for fish).' },
  { value: 'optional', label: 'Now or schedule', hint: 'Customer picks quick delivery or a time slot in the cart.' },
  { value: 'required', label: 'Pre-order only', hint: 'Customer must pick a day and time slot. Groceries in the same cart come with it.' },
] as const;
export type SlotDelivery = (typeof OPTIONS)[number]['value'];

export function SlotDeliveryField({ value, onChange }: { value: SlotDelivery; onChange: (value: SlotDelivery) => void }) {
  return (
    <fieldset className="flex flex-col gap-1.5 text-sm text-ink">
      <legend className="mb-1 font-medium">Delivery type (fish)</legend>
      {OPTIONS.map((option) => (
        <label key={option.value} className="flex items-start gap-2">
          <input type="radio" className="mt-0.5" name="slot-delivery" checked={value === option.value} onChange={() => onChange(option.value)} />
          <span>
            {option.label}
            <span className="block text-xs text-muted">{option.hint}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
