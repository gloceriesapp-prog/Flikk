// What the campaign cards share with the header above them: which card is in
// front, and how far the row has slid, so the top of the app blends with it.
import { useLayoutEffect } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import { create } from 'zustand';

interface Row { position: SharedValue<number>; width: number; colours: string[] }
interface CampaignTintState {
  row: Row | null;
  front: number;
  /** Set by the deal grid: tinted search and flat category tabs. */
  skin: { glass: string } | null;
  /** Home's All tab is showing the cards and owns the header. */
  active: boolean;
  /** The page has scrolled past the cards, so they stop moving. */
  scrolledAway: boolean;
}
export const useCampaignTintStore = create<CampaignTintState>(() => ({ row: null, front: 0, skin: null, active: false, scrolledAway: false }));

/**
 * One colour layer per card, stacked in card order. While the row slides from
 * one card to the next, the lower of the two is solid and the upper one fades,
 * which gives an exact blend of the two colours (also from the last to the first).
 */
export function campaignLayerOpacity(index: number, position: number, count: number): number {
  'worklet';
  const from = Math.floor(position);
  const progress = position - from;
  const current = ((from % count) + count) % count;
  const next = (current + 1) % count;
  if (index === Math.min(current, next)) return 1;
  if (index !== Math.max(current, next)) return 0;
  return index === next ? progress : 1 - progress;
}

type SetHeader = (color: string | null, stops?: string[] | null) => void;

// Keeps the header store on the front card's colour (so its text and the status
// bar stay readable) without re-rendering Home every time the row moves.
export function useCampaignHeader({ owns, active, colours, fade, glass, color, stops, setHeader }: {
  owns: boolean; active: boolean; colours: string[];
  /** With `glass`, a single steady colour that fades in from `fade`. */
  fade?: string; glass?: string; color: string; stops?: string[] | null; setHeader: SetHeader;
}) {
  const key = colours.join();
  useLayoutEffect(() => {
    // A retained Home screen must not overwrite Store's mode-switch intent.
    if (!owns) return undefined;
    if (!active) {
      setHeader(color, stops);
      return undefined;
    }
    const list = key.split(',');
    const paint = () => {
      const front = list[useCampaignTintStore.getState().front % list.length]!;
      setHeader(fade ?? front, [fade ?? front, front, front]);
    };
    useCampaignTintStore.setState({ active: true, skin: glass ? { glass } : null });
    paint();
    const stop = useCampaignTintStore.subscribe((state, previous) => { if (state.front !== previous.front) paint(); });
    return () => {
      stop();
      useCampaignTintStore.setState({ active: false, skin: null });
    };
  }, [owns, active, key, fade, glass, color, stops, setHeader]);
}
