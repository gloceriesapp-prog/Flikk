// Why Gloceries, in four lines. Facts the product actually delivers.
import { BagIcon, FlashIcon, TruckIcon, WalletIcon } from '@/components/icons/iconly';

const VALUES = [
  { Icon: FlashIcon, title: 'Fast local delivery', text: 'Riders from your own area' },
  { Icon: BagIcon, title: 'Fresh every day', text: 'Straight from shops near you' },
  { Icon: WalletIcon, title: 'UPI or cash', text: 'Pay the way you like' },
  { Icon: TruckIcon, title: 'Live order tracking', text: 'Packed, picked up, on the way' },
];

export function ValueStrip() {
  return (
    <section className="home-section" aria-label="Why Gloceries">
      <ul className="home-values">
        {VALUES.map((value) => (
          <li key={value.title}>
            <span className="home-value-icon"><value.Icon size={22} /></span>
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
