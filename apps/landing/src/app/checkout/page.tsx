import { redirect } from 'next/navigation';
// The cart moved to /cart; old links and bookmarks still arrive here.
export default function CheckoutPage() {
  redirect('/cart');
}
