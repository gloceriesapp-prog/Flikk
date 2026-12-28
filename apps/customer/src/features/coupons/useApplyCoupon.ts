import { useEffect, useRef, useState } from 'react';
import { validatePromoCode } from '../../api/promos';
import { useAuthStore } from '../../store/useAuthStore';
import { useCartStore } from '../../store/useCartStore';

/** Coupon entry shared by the cart card and the coupon page. The server decides the discount. */
export function useApplyCoupon(initialCode = '') {
  const [code, setCode] = useState(initialCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const mounted = useRef(true);
  const inFlight = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  /** True once the coupon is on the cart. */
  async function apply(itemTotal: number): Promise<boolean> {
    const normalized = code.trim().toUpperCase();
    const cart = useCartStore.getState();
    if (!normalized || !cart.items.length || inFlight.current) return false;
    const customerId = useAuthStore.getState().customerId;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await validatePromoCode(normalized, itemTotal);
      if (!mounted.current) return false;
      if (cart.items !== useCartStore.getState().items || customerId !== useAuthStore.getState().customerId) {
        setError('Your cart changed. Return to Checkout and try again.');
        return false;
      }
      if ('error' in result) {
        setError(result.error);
        return false;
      }
      useCartStore.getState().setAppliedPromo({ code: normalized, discountAmount: result.discountAmount });
      return true;
    } catch {
      if (mounted.current) setError('Could not apply this coupon. Please try again.');
      return false;
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return { code, busy, error, apply, changeCode: (value: string) => { setCode(value); setError(''); } };
}
