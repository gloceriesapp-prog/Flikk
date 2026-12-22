// Why Gloceries, in four lines. Facts the product actually delivers.
import { HugeiconsIcon } from '@hugeicons/react';
import { DeliveryTruck01Icon, FlashIcon, Leaf01Icon, Wallet01Icon } from '@hugeicons/core-free-icons';

const VALUES = [
  { icon: FlashIcon, title: 'Fast local delivery', text: 'Riders from your own area' },
  { icon: Leaf01Icon, title: 'Fresh every day', text: 'Straight from shops near you' },
  { icon: Wallet01Icon, title: 'UPI or cash', text: 'Pay the way you like' },
  { icon: DeliveryTruck01Icon, title: 'Live order tracking', text: 'Packed, picked up, on the way' },
];

export function ValueStrip() {
  return (
    <section className="home-section" aria-label="Why Gloceries">
      <ul className="home-values">
        {VALUES.map((value) => (
          <li key={value.title}>
            <span className="home-value-icon"><HugeiconsIcon icon={value.icon} size={22} /></span>
            <span>
              <strong>{value.title}</strong>
              <small>{value.text}</small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
