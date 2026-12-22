import { createContext, useContext, useLayoutEffect, useRef } from 'react';

export const ScreenImageReadinessContext = createContext<((uri: string) => () => void) | null>(null);

// One observer for an actually mounted image. Cached loads, failures, source
// changes and unmounts all release it; images elsewhere have no loading gate.
export function useScreenImageReadiness(uri?: string) {
  const register = useContext(ScreenImageReadinessContext);
  const release = useRef<(() => void) | undefined>(undefined);
  useLayoutEffect(() => {
    release.current = uri && register ? register(uri) : undefined;
    return () => { release.current?.(); release.current = undefined; };
  }, [register, uri]);
  return () => release.current?.();
}
