import { useDeferredValue, useEffect, useState } from 'react';
import { HEADER_SWITCH_MS } from '../header-theme/homeHeaderTheme';

// Native section mounts cannot be interrupted once Fabric starts committing
// them. Let the shared tint finish first, keeping the existing shelf visible.
// Only the latest intent mounts; a hidden Home does no speculative UI work.
export function useSettledHomeContent<T>(requested: T, focused: boolean) {
  const [settled, setSettled] = useState(requested);
  useEffect(() => {
    if (!focused || Object.is(requested, settled)) return;
    const timer = setTimeout(() => setSettled(requested), HEADER_SWITCH_MS + 40);
    return () => clearTimeout(timer);
  }, [focused, requested, settled]);
  return useDeferredValue(settled);
}
