export type HeaderResizeMode = 'cover' | 'contain';
export type HeaderTextMode = 'auto' | 'white' | 'dark';

export interface HomeHeaderThemeConfig {
  enabled: boolean;
  imageUrl: string | null;
  resizeMode: HeaderResizeMode;
  overlayColor: string;
  overlayOpacity: number;
  textMode: HeaderTextMode;
  topColor: string | null;
  bottomColor: string | null;
  statusStripColor: string | null;
}

export const HEADER_THEME_KEYS: {
  enabled: string;
  imageUrl: string;
  resizeMode: string;
  overlayColor: string;
  overlayOpacity: string;
  textMode: string;
  topColor: string;
  bottomColor: string;
  statusStripColor: string;
};

export const ALL_TAB_IMAGE_KEY: string;
export const QUICK_CATEGORIES_ENABLED_KEY: string;
export const HEADER_RESIZE_MODES: readonly HeaderResizeMode[];
export const HEADER_TEXT_MODES: readonly HeaderTextMode[];
export const DEFAULT_HEADER_THEME: HomeHeaderThemeConfig;

export function readHeaderTheme(copyInput: unknown): HomeHeaderThemeConfig;
export function validateHeaderThemeInput(input: unknown): HomeHeaderThemeConfig;
export function writeHeaderThemeToCopy(
  currentCopy: unknown,
  input: unknown,
): { copy: Record<string, string>; theme: HomeHeaderThemeConfig };
export function headerHexWithOpacity(hex: string, opacityPercent: number): string;
