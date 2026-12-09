import { useDeferredValue, useState } from 'react';

// No fixed delay: let React prepare expensive shelves at interruptible
// priority. Hidden Home keeps its last selection until it becomes visible.
export function useSettledHomeContent<T>(requested: T, focused: boolean, cached = false) {
  const [visible, setVisible] = useState(requested);
  if (focused && !Object.is(requested, visible)) setVisible(requested);
  const deferred = useDeferredValue(visible);
  // A ready destination can paint its cache immediately, avoiding the interim
  // switching loader. Cold shelves still get interruptible preparation.
  return focused && cached ? requested : deferred;
}
