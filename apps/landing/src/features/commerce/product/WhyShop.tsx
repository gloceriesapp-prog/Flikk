import { BagIcon, TruckIcon, WalletIcon } from '@/components/icons/iconly';

// Only things that are true of every order; no speed, price or range claims.
const REASONS = [
  { icon: BagIcon, title: 'From shops near you', text: 'Every item is sold by a local partner shop, not a warehouse.' },
  { icon: TruckIcon, title: 'Delivered to your door', text: 'A local rider brings your order from the shop.' },
  { icon: WalletIcon, title: 'Pay the way you like', text: 'Choose from the payment options shown at checkout.' },
];

export function WhyShop() {
  return (
    <section className="pdp-why">
      <h2>Why shop from Gloceries?</h2>
      <ul>
        {REASONS.map(({ icon: Icon, title, text }) => (
          <li key={title}>
            <span aria-hidden="true">
              <Icon size={24} />
            </span>
            <div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
