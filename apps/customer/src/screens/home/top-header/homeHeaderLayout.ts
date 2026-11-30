import { createContext } from 'react';

export const HomeHeaderHeightContext = createContext(0);

export function homeHeaderTranslation(offset: number, height: number) {
  'worklet';
  if (offset <= 0 || height <= 0) return 0;
  return -Math.min(height, offset);
}
