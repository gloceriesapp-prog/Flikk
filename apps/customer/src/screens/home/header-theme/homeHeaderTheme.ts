// Home's header colour follows the picked quick category: red for All, each
// category's own rich colour (homeHeaderPalette TAB_HEADER_COLORS), white text
// throughout. Scrolling and selection share one UI-thread colour controller.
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
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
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
  // Admin-configured Home header text contrast override ('white' = white text,
  // 'dark' = dark ink text, 'auto' = compute from active header background).
  customTextMode: 'auto' | 'white' | 'dark';
  setCustomTextMode: (mode: 'auto' | 'white' | 'dark') => void;
  // Admin's text and icon colour for the tab Home is showing ('auto' elsewhere).
  tabTextMode: 'auto' | 'white' | 'black';
  setTabTextMode: (mode: 'auto' | 'white' | 'black') => void;
  // Admin's animated sky for the tab Home is showing.
  sky: 'day' | 'night' | null;
  setSky: (sky: 'day' | 'night' | null) => void;
  // null: no tint (Home not showing), the header falls back to HOME_HEADER_COLOR.
  color: string | null;
  // Admin's top-to-bottom colours for the picked category; null = built-in look.
  stops: string[] | null;
  gloceriesColor: string;
  gloceriesStops: string[] | null;
  setColor: (color: string | null, stops?: string[] | null) => void;
  setModeColor: (udupi: boolean) => void;
}

export const useHomeHeaderThemeStore = create<HeaderThemeState>((set) => ({
  homeVideoVisible: false,
  setHomeVideoVisible: (homeVideoVisible) => set(state => state.homeVideoVisible === homeVideoVisible ? state : { homeVideoVisible }),
  customTextMode: 'auto',
  setCustomTextMode: (customTextMode) => set(state => state.customTextMode === customTextMode ? state : { customTextMode }),
  sky: null,
  setSky: (sky) => set(state => state.sky === sky ? state : { sky }),
  tabTextMode: 'auto',
  setTabTextMode: (tabTextMode) => set(state => state.tabTextMode === tabTextMode ? state : { tabTextMode }),
  color: null,
  stops: null,
  gloceriesColor: HOME_HEADER_COLOR,
  gloceriesStops: null,
  setColor: (color, stops = null) =>
    set((state) =>
      state.color === color && state.stops?.join() === stops?.join()
        ? state
        : {
            color,
            stops,
            ...(color && color !== HEADER_COLORS.udupi ? { gloceriesColor: color, gloceriesStops: stops } : {}),
          },
    ),
  setModeColor: (udupi) =>
    set((state) => {
      const color = udupi ? HEADER_COLORS.udupi : state.gloceriesColor;
      return state.color === color ? state : { color, stops: udupi ? null : state.gloceriesStops };
    }),
}));

type HeaderTint = {
  tint: SharedValue<string>;
  mid: SharedValue<string>;
  bottom: SharedValue<string>;
  deep: SharedValue<string>;
  accent: SharedValue<string>;
};
const HeaderTintContext = createContext<HeaderTint | null>(null);

// One controller for the shell, search sheet and category row. Subscribe to
// intent directly: schedule native animations before heavy content renders,
// rather than waiting for a separate React effect in every header component.
export function headerColors(color: string, stops?: string[] | null) {
  const palette = paletteForHeaderColor(color);
  const bottom = stops?.[stops.length - 1] ?? palette.bottom;
  return { tint: color, mid: stops ? stops[1] ?? color : bottom, bottom, deep: palette.strip, accent: palette.accent };
}
const currentColors = () => {
  const { color, stops } = useHomeHeaderThemeStore.getState();
  return headerColors(color ?? HOME_HEADER_COLOR, stops);
};

export function HomeHeaderThemeProvider({ children }: { children: ReactNode }) {
  const initial = currentColors();
  const tint = useSharedValue(initial.tint);
  const mid = useSharedValue(initial.mid);
  const bottom = useSharedValue(initial.bottom);
  const deep = useSharedValue(initial.deep);
  const accent = useSharedValue(initial.accent);
  const value = useMemo(() => ({ tint, mid, bottom, deep, accent }), [tint, mid, bottom, deep, accent]);
  useLayoutEffect(() => {
    let requested = '';
    const update = () => {
      const nextColors = currentColors();
      const next = `${nextColors.tint}|${nextColors.mid}|${nextColors.bottom}`;
      if (requested === next) return;
      requested = next;
      // Reanimated string withTiming from a JS store subscriber can lag or
      // retain the previous header background across heavy tab/tile mounts on
      // both iOS and Android (leaving e.g. green status strip/search bar over
      // Meat's red header). Snap atomically so every header slice stays in lockstep.
      tint.set(nextColors.tint);
      mid.set(nextColors.mid);
      bottom.set(nextColors.bottom);
      deep.set(nextColors.deep);
      accent.set(nextColors.accent);
    };
    const unsubscribe = useHomeHeaderThemeStore.subscribe(update);
    // Subscribe before reconciling: child layout effects may publish a tint.
    update();
    return unsubscribe;
  }, [tint, mid, bottom, deep, accent]);
  return createElement(HeaderTintContext.Provider, { value }, children);
}

export function useHeaderTint(deep: boolean | 'mid' | 'bottom' = false): SharedValue<string> {
  const theme = useContext(HeaderTintContext);
  if (!theme) throw new Error('Home header tint requires HomeHeaderThemeProvider.');
  return deep === 'mid' ? theme.mid : deep === 'bottom' ? theme.bottom : deep ? theme.deep : theme.tint;
}

export function useHeaderAccent() {
  const theme = useContext(HeaderTintContext);
  if (!theme) throw new Error('Home header theme provider missing.');
  return theme.accent;
}
export function useHeaderIsLight() {
  return useHomeHeaderThemeStore((state) => {
    if (state.tabTextMode === 'black') return true;
    if (state.tabTextMode === 'white') return false;
    if (state.customTextMode === 'dark') return true;
    if (state.customTextMode === 'white') return false;
    return isLightHeaderColor(state.color ?? HOME_HEADER_COLOR);
  });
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
