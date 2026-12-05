// Home's header colour follows what the customer is browsing: deep ink
// (HOME_HEADER_COLOR) for All, its own colour for each category tab and for Udupi. The colour runs
// from the top switch down through the search sheet and the category row,
// eases to the new colour on a switch, and fades the sticky parts to white
// over FADE_DISTANCE of scroll. Selection intent starts one shared UI-thread transition.
import { createContext, createElement, useContext, useLayoutEffect, useMemo, type ReactNode } from 'react';
import { create } from 'zustand';
import {
  Easing,
  Extrapolation,
  ReduceMotion,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

// Fixed header colours by Home mode. All are dark enough for the header's
// white text (4.5:1+, tested).
export const HEADER_COLORS = {
  all: '#0C1413', // deep ink
  udupi: '#852B27', // deep laterite red, Udupi's own stone
  preorder: '#0E7490',
} as const;
export const HOME_HEADER_COLOR = HEADER_COLORS.all;
export const FADE_DISTANCE = 120;
export const HEADER_SWITCH_MS = 220;

// Rich enough for the header's white text. Unknown tabs get FALLBACK_COLOR.
const TAB_COLORS: Record<string, string> = {
  grocery: '#0D9488',
  groceries: '#0D9488',
  fresh: '#16A34A',
  'non veg': '#DC2626',
  'meat & fish': '#DC2626',
  dairy: '#0284C7',
};
const FALLBACK_COLOR = '#4F46E5';

export function colorForTab(name: string) {
  return TAB_COLORS[name.trim().toLowerCase()] ?? FALLBACK_COLOR;
}

// The one rule for the header colour, by what Home is showing:
// Udupi mode > Pre-order > the picked category tab > All.
export function headerColorFor({ udupi, preorder, tabName, tabHeaderColor }: { udupi: boolean; preorder: boolean; tabName?: string | null; tabHeaderColor?: string | null }) {
  if (udupi) return HEADER_COLORS.udupi;
  if (preorder) return HEADER_COLORS.preorder;
  if (tabHeaderColor && /^#[0-9a-f]{6}$/i.test(tabHeaderColor)) return tabHeaderColor;
  return tabName ? colorForTab(tabName) : HEADER_COLORS.all;
}

// Same hue, darker: the status-bar strip above the switch.
export function deepen(hex: string, amount = 0.5) {
  const value = parseInt(hex.slice(1), 16);
  const channel = (shift: number) => Math.round(((value >> shift) & 255) * (1 - amount));
  return `#${[16, 8, 0].map((shift) => channel(shift).toString(16).padStart(2, '0')).join('')}`;
}

interface HeaderThemeState {
  // null: no tint (Home not showing), the header falls back to HOME_HEADER_COLOR.
  color: string | null;
  gloceriesColor: string;
  setColor: (color: string | null) => void;
  setModeColor: (udupi: boolean) => void;
}

export const useHomeHeaderThemeStore = create<HeaderThemeState>((set) => ({
  color: null,
  gloceriesColor: HOME_HEADER_COLOR,
  setColor: (color) => set(state => state.color === color ? state : {
    color,
    ...(color && color !== HEADER_COLORS.udupi ? { gloceriesColor: color } : {}),
  }),
  setModeColor: (udupi) => set(state => {
    const color = udupi ? HEADER_COLORS.udupi : state.gloceriesColor;
    return state.color === color ? state : { color };
  }),
}));

type HeaderTint = { tint: SharedValue<string>; deep: SharedValue<string> };
const HeaderTintContext = createContext<HeaderTint | null>(null);

// One controller for the shell, search sheet and category row. Subscribe to
// intent directly: schedule the UI-thread animation before heavy content renders,
// rather than waiting for a separate React effect in every header component.
export function HomeHeaderThemeProvider({ children }: { children: ReactNode }) {
  const initial = useHomeHeaderThemeStore.getState().color ?? HOME_HEADER_COLOR;
  const tint = useSharedValue(initial);
  const deep = useSharedValue(deepen(initial));
  const value = useMemo(() => ({ tint, deep }), [tint, deep]);
  useLayoutEffect(() => {
    let target = initial;
    const update = () => {
      const next = useHomeHeaderThemeStore.getState().color ?? HOME_HEADER_COLOR;
      if (target === next) return;
      target = next;
      const config = { duration: HEADER_SWITCH_MS, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System };
      tint.set(withTiming(next, config));
      deep.set(withTiming(deepen(next), config));
    };
    const unsubscribe = useHomeHeaderThemeStore.subscribe(update);
    update();
    return unsubscribe;
    // Shared values are stable; initial is the mount-time starting colour.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tint, deep]);
  return createElement(HeaderTintContext.Provider, { value }, children);
}

export function useHeaderTint(deep = false): SharedValue<string> {
  const theme = useContext(HeaderTintContext);
  if (!theme) throw new Error('Home header tint requires HomeHeaderThemeProvider.');
  return deep ? theme.deep : theme.tint;
}

// 0 at rest (tinted), 1 once scrolled FADE_DISTANCE (white).
export function fadeProgress(y: number) {
  'worklet';
  return interpolate(y, [0, FADE_DISTANCE], [0, 1], Extrapolation.CLAMP);
}

// Tinted at rest, white once scrolled. `mix` lightens the tint towards white
// (0.88 gives the soft card colour of unpicked tabs).
export function useTintToWhite(scrollY: SharedValue<number>, tint: SharedValue<string>, mix = 0) {
  return useAnimatedStyle(() => {
    const rest = mix ? interpolateColor(mix, [0, 1], [tint.value, '#FFFFFF']) : tint.value;
    return { backgroundColor: interpolateColor(fadeProgress(scrollY.value), [0, 1], [rest, mix ? '#F1F3F6' : '#FFFFFF']) };
  });
}
