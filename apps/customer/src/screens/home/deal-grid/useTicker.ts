import { useEffect, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { useReducedMotion } from 'react-native-reanimated';
import { useCampaignTintStore } from '../campaign-cards/campaignTintStore';

// Counts up while there is something to change and the block is being looked at.
export function useTicker(count: number, ms: number): number {
  const [step, setStep] = useState(0);
  const focused = useIsFocused();
  const reduceMotion = useReducedMotion();
  const away = useCampaignTintStore(state => state.scrolledAway);
  const running = count > 1 && focused && !reduceMotion && !away;
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setStep(value => value + 1), ms);
    return () => clearInterval(timer);
  }, [running, ms]);
  return step;
}
