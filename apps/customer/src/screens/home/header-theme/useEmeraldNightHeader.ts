import { useWelcomeGiftProgress } from '../welcome-gifts/useWelcomeGiftProgress';

// Delivered purchases, not app opens, cart additions or expired gifts, unlock
// the returning-shopper sky. Unknown/failed history keeps the welcome colour.
export function useEmeraldNightHeader(isAll: boolean, isFocused: boolean): boolean {
  const { completed } = useWelcomeGiftProgress();
  return isAll && isFocused && Number.isSafeInteger(completed) && completed >= 3;
}
