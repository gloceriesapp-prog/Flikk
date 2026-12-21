// Home's header colour follows the picked quick category: red for All, each
// category's own rich colour (homeHeaderPalette TAB_HEADER_COLORS), white text
// throughout. Scrolling and selection share one UI-thread colour controller.
import { Platform } from 'react-native';
import {
  createContext,
  createElement,
  useContext,
  useLayoutEffect,
  useMemo,
  type ReactNode,
} from 'react';
import { create } from 'zustand';
import {
  HOME_TAB_PALETTES,
  UDUPI_HEADER_COLOR,
  paletteForTab,
  paletteForHeaderColor,
  isLightHeaderColor,
  HOME_HEADER_BACKGROUND,
  TAB_HEADER_COLORS,
  DEFAULT_TAB_HEADER,
} from './homeHeaderPalette';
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

// Light palettes use ink text; regional/festival colours retain white text.
export const HEADER_COLORS = {
  all: HOME_HEADER_BACKGROUND,
  udupi: UDUPI_HEADER_COLOR,
  preorder: '#0E7490',
} as const;
export const HOME_HEADER_COLOR = HEADER_COLORS.all;
export const FADE_DISTANCE = 120;
// Per-tab colours (below) stay available; off = one header colour for all tabs.
const SHARED_TAB_HEADER = true;
// Tab colours live in homeHeaderPalette (TAB_HEADER_COLORS). Matched on key or
// name: known aliases (Non-Veg -> meat, Festivals -> christmas) first, then
// letters only, so custom tabs like Snacks and Ice Cream match too.
export function ownTabHeaderColor(...names: (string | null | undefined)[]) {
  for (const name of names) {
    if (!name) continue;
    const palette = paletteForTab(name);
    const alias = (Object.keys(HOME_TAB_PALETTES) as (keyof typeof HOME_TAB_PALETTES)[]).find((key) => HOME_TAB_PALETTES[key] === palette);
    const color = TAB_HEADER_COLORS[alias ?? name.toLowerCase().replace(/[^a-z]/g, '')];
    if (color) return color;
  }
  return undefined;
}
export const HEADER_SURFACE_MIX = 0.86;
export const HEADER_SWITCH_MS = 220;

// Stable content keys work even when a tab's displayed title is translated.
const FALLBACK_COLOR = HOME_TAB_PALETTES.all.header;
export function colorForTab(name: string) {
  return paletteForTab(name)?.header ?? FALLBACK_COLOR;
}

// The one rule for the header colour, by what Home is showing:
// Udupi mode > Pre-order > the picked category tab > All.
export function headerColorFor({
  udupi,
  preorder,
  tabName,
  tabKey,
  tabHeaderColor,
}: {
  udupi: boolean;
  preorder: boolean;
  tabName?: string | null;
  tabKey?: string | null;
  tabHeaderColor?: string | null;
}) {
  if (udupi) return HEADER_COLORS.udupi;
  if (preorder) return HEADER_COLORS.preorder;
  // All is red; each quick category has its own colour; others steel blue.
  const isAll = [tabKey, tabName].every(name => !name || /^all$/i.test(name.trim()));
  if (SHARED_TAB_HEADER) return isAll ? HEADER_COLORS.all : ownTabHeaderColor(tabKey, tabName) ?? DEFAULT_TAB_HEADER;
  if (
    paletteForTab(tabKey ?? tabName ?? '') === HOME_TAB_PALETTES.christmas ||
    paletteForTab(tabName ?? '') === HOME_TAB_PALETTES.christmas
  )
    return HOME_TAB_PALETTES.christmas.header;
  if (tabHeaderColor && /^#[0-9a-f]{6}$/i.test(tabHeaderColor)) return tabHeaderColor;
  const named = tabName ? paletteForTab(tabName) : undefined;
  return (
    named?.header ??
    (tabKey ? paletteForTab(tabKey)?.header : undefined) ??
    (tabName ? colorForTab(tabName) : HEADER_COLORS.all)
  );
}

// Same hue, darker: the status-bar strip above the switch.
export function deepen(hex: string, amount = 0.5) {
  const value = parseInt(hex.slice(1), 16);
  const channel = (shift: number) => Math.round(((value >> shift) & 255) * (1 - amount));
  return `#${[16, 8, 0].map((shift) => channel(shift).toString(16).padStart(2, '0')).join('')}`;
}

export function headerStripColor(color: string) {
  return paletteForHeaderColor(color).strip;
}

interface HeaderThemeState {
  homeVideoVisible: boolean;
  setHomeVideoVisible: (visible: boolean) => void;
  // null: no tint (Home not showing), the header falls back to HOME_HEADER_COLOR.
  color: string | null;
  gloceriesColor: string;
  setColor: (color: string | null) => void;
  setModeColor: (udupi: boolean) => void;
}

export const useHomeHeaderThemeStore = create<HeaderThemeState>((set) => ({
  homeVideoVisible: false,
  setHomeVideoVisible: (homeVideoVisible) => set(state => state.homeVideoVisible === homeVideoVisible ? state : { homeVideoVisible }),
  color: null,
  gloceriesColor: HOME_HEADER_COLOR,
  setColor: (color) =>
    set((state) =>
      state.color === color
        ? state
        : {
            color,
            ...(color && color !== HEADER_COLORS.udupi ? { gloceriesColor: color } : {}),
          },
    ),
  setModeColor: (udupi) =>
    set((state) => {
      const color = udupi ? HEADER_COLORS.udupi : state.gloceriesColor;
      return state.color === color ? state : { color };
    }),
}));

type HeaderTint = {
  tint: SharedValue<string>;
  bottom: SharedValue<string>;
  deep: SharedValue<string>;
  accent: SharedValue<string>;
};
const HeaderTintContext = createContext<HeaderTint | null>(null);

// One controller for the shell, search sheet and category row. Subscribe to
// intent directly: schedule native animations before heavy content renders,
// rather than waiting for a separate React effect in every header component.
function headerColors(color: string) {
  const palette = paletteForHeaderColor(color);
  return { tint: color, bottom: palette.bottom, deep: palette.strip, accent: palette.accent };
}

export function HomeHeaderThemeProvider({ children }: { children: ReactNode }) {
  const initial = headerColors(useHomeHeaderThemeStore.getState().color ?? HOME_HEADER_COLOR);
  const tint = useSharedValue(initial.tint);
  const bottom = useSharedValue(initial.bottom);
  const deep = useSharedValue(initial.deep);
  const accent = useSharedValue(initial.accent);
  const value = useMemo(() => ({ tint, bottom, deep, accent }), [tint, bottom, deep, accent]);
  useLayoutEffect(() => {
    let requested = useHomeHeaderThemeStore.getState().color ?? HOME_HEADER_COLOR;
    const update = () => {
      const next = useHomeHeaderThemeStore.getState().color ?? HOME_HEADER_COLOR;
      if (requested === next) return;
      requested = next;
      const nextColors = headerColors(next);
      // Android Reanimated string withTiming from a JS store subscriber can lag
      // or retain the previous header background across heavy tab/tile mounts
      // (leaving e.g. burgundy over Pooja's sage search bar). Snap atomically
      // on Android so status bar, header, search and tabs move in lockstep.
      if (Platform.OS === 'android') {
        tint.set(nextColors.tint);
        bottom.set(nextColors.bottom);
        deep.set(nextColors.deep);
        accent.set(nextColors.accent);
        return;
      }
      const config = {
        duration: HEADER_SWITCH_MS,
        easing: Easing.out(Easing.cubic),
        reduceMotion: ReduceMotion.System,
      };
      // Schedule native animations directly from the store subscription.
      // Nested runOnUI dispatch retained the previous background on Android.
      tint.set(withTiming(nextColors.tint, config));
      bottom.set(withTiming(nextColors.bottom, config));
      deep.set(withTiming(nextColors.deep, config));
      accent.set(withTiming(nextColors.accent, config));
    };
    const unsubscribe = useHomeHeaderThemeStore.subscribe(update);
    // Subscribe before reconciling: child layout effects may publish a tint.
    const nextColors = headerColors(useHomeHeaderThemeStore.getState().color ?? HOME_HEADER_COLOR);
    tint.set(nextColors.tint);
    bottom.set(nextColors.bottom);
    deep.set(nextColors.deep);
    accent.set(nextColors.accent);
    return unsubscribe;
  }, [tint, bottom, deep, accent]);
  return createElement(HeaderTintContext.Provider, { value }, children);
}

export function useHeaderTint(deep: boolean | 'bottom' = false): SharedValue<string> {
  const theme = useContext(HeaderTintContext);
  if (!theme) throw new Error('Home header tint requires HomeHeaderThemeProvider.');
  return deep === 'bottom' ? theme.bottom : deep ? theme.deep : theme.tint;
}

export function useHeaderAccent() {
  const theme = useContext(HeaderTintContext);
  if (!theme) throw new Error('Home header theme provider missing.');
  return theme.accent;
}
export function useHeaderIsLight() {
  return useHomeHeaderThemeStore((state) => isLightHeaderColor(state.color ?? HOME_HEADER_COLOR));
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
    return {
      backgroundColor: interpolateColor(
        fadeProgress(scrollY.value),
        [0, 1],
        [rest, mix ? '#F1F3F6' : '#FFFFFF'],
      ),
    };
  });
}
