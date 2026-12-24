import { useDeferredValue, useState } from 'react';

// No fixed delay: let React prepare expensive shelves at interruptible
// priority. Hidden Home keeps its last selection until it becomes visible.
export function useSettledHomeContent<T>(requested: T, focused: boolean) {
  const [visible, setVisible] = useState(requested);
  if (focused && !Object.is(requested, visible)) setVisible(requested);
  // Cache readiness does not make mounting product cards cheap. Always defer
  // shelves so the selected tile and header can commit before that work.
  return useDeferredValue(visible);
}
