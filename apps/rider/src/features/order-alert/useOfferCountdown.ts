// Seconds left on an offer and the fraction of its window remaining (1 → 0),
// ticking every second. With no server deadline it counts the window down
// from first render instead, so the bar still conveys urgency.

import { useEffect, useState } from 'react';

export function useOfferCountdown(expiresAt: number | null, windowSeconds: number) {
  const [deadline] = useState(() => expiresAt ?? Date.now() + windowSeconds * 1000);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const secondsLeft = Math.max(0, Math.ceil((deadline - now) / 1000));
  const fraction = Math.min(1, secondsLeft / windowSeconds);
  return { secondsLeft, fraction, expired: secondsLeft === 0 };
}
