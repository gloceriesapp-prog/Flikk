'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { WebSessionProvider } from './auth/WebSessionProvider';
import { usePathname } from 'next/navigation';
import { CART_STORAGE, changeQuantity, restoreCart, lineKey } from './cart';
import type { CartLine } from './types';
interface CartState {
  lines: CartLine[];
  ready: boolean;
  change: (line: CartLine, delta: number) => void;
  clear: () => void;
  consume: (
    items: {
      product_id: string;
      variant_id: string | null;
      quantity: number;
      cut_size?: CartLine['cut_size'];
      option_id?: string;
      serving?: string;
    }[],
  ) => void;
}
const Context = createContext<CartState | null>(null);
export function CommerceProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // Hydrate browser persistence only after the server-rendered first frame.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLines(
      (() => {
        try {
          return restoreCart(localStorage.getItem(CART_STORAGE));
        } catch {
          return [];
        }
      })(),
    );
    setReady(true);
    const sync = (event: StorageEvent) => {
      if (event.key === CART_STORAGE) setLines(restoreCart(event.newValue));
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  function update(next: CartLine[]) {
    setLines(next);
    try {
      localStorage.setItem(CART_STORAGE, JSON.stringify(next));
    } catch {
      /* Cart remains usable when browser storage is full. */
    }
  }
  function change(line: CartLine, delta: number) {
    setLines((current) => {
      const next = changeQuantity(current, line, delta);
      try {
        localStorage.setItem(CART_STORAGE, JSON.stringify(next));
      } catch {}
      return next;
    });
  }
  function consume(items: Parameters<CartState['consume']>[0]) {
    setLines((current) => {
      const quantities = new Map(items.map((item) => [lineKey(item), item.quantity]));
      const next = current
        .map((line) => ({
          ...line,
          quantity: Math.max(0, line.quantity - (quantities.get(line.key) ?? 0)),
        }))
        .filter((line) => line.quantity > 0);
      try {
        localStorage.setItem(CART_STORAGE, JSON.stringify(next));
      } catch {}
      return next;
    });
  }
  const count = lines.reduce((total, line) => total + line.quantity, 0);
  return (
    <WebSessionProvider>
      <Context.Provider value={{ lines, ready, change, consume, clear: () => update([]) }}>
        {children}
        {ready && count > 0 && pathname !== '/checkout' && pathname !== '/orders' && (
          <Link href="/checkout" className="web-cart-dock" aria-label={`View cart, ${count} items`}>
            <span>
              <strong>
                {count} {count === 1 ? 'item' : 'items'}
              </strong>
              <small>Review your cart</small>
            </span>
            <span>Cart →</span>
          </Link>
        )}
      </Context.Provider>
    </WebSessionProvider>
  );
}
export function useWebCart() {
  const value = useContext(Context);
  if (!value) throw new Error('CommerceProvider missing');
  return value;
}
