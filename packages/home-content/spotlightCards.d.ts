export type SpotlightTargetType = 'category' | 'subcategory' | 'home_tab' | 'home_section' | 'deal_zone' | 'search' | 'store_tab';
export type SpotlightImageFit = 'contain' | 'cover';
export type SpotlightTextTheme = 'dark' | 'light';

export interface SpotlightCard {
  id: string;
  title: string;
  imageUrl: string;
  bgFrom: string;
  bgTo: string;
  textTheme: SpotlightTextTheme;
  imageFit: SpotlightImageFit;
  /** Brand logo shown in the card's top tab; the title is used without one. */
  logoUrl?: string;
  showOverlay: boolean;
  targetType: SpotlightTargetType;
  targetId: string;
  targetParentId?: string;
  targetLabel: string;
  enabled: boolean;
}

export interface SpotlightPreset {
  id: string;
  label: string;
  bgFrom: string;
  bgTo: string;
  textTheme: SpotlightTextTheme;
}

export interface SpotlightCardsState {
  configured: boolean;
  enabled: boolean;
  heading: string;
  cards: SpotlightCard[];
}

export interface SpotlightCardsInput {
  enabled: boolean;
  heading?: string;
  cards: Partial<SpotlightCard>[];
}

export declare const SPOTLIGHT_KEY_PREFIX: string;
export declare const MAX_SPOTLIGHT_CARDS: number;
export declare const SPOTLIGHT_TITLE_MAX: number;
export declare const SPOTLIGHT_TARGET_TYPES: readonly SpotlightTargetType[];
export declare const SPOTLIGHT_IMAGE_FITS: readonly SpotlightImageFit[];
export declare const SPOTLIGHT_TEXT_THEMES: readonly SpotlightTextTheme[];
export declare const DEFAULT_SPOTLIGHT_PRESETS: readonly SpotlightPreset[];

export declare function twoLineTitle(title: string): string;
export declare function isSpotlightCardKey(key: string): boolean;
export declare function readSpotlightCards(copy?: Record<string, string | undefined>): SpotlightCardsState;
export declare function validateSpotlightCardsConfig(input: unknown): { enabled: boolean; heading: string; cards: SpotlightCard[] };
export declare function writeSpotlightCardsToCopy(
  baseCopy: Record<string, unknown> | null | undefined,
  input: unknown,
): { copy: Record<string, string>; config: { enabled: boolean; heading: string; cards: SpotlightCard[] } };
