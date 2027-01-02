import type { SpotlightTargetType } from './spotlightCards.js';

export interface SlidingCard {
  title: string; subtitle: string; buttonLabel: string; imageUrl: string; imageFit: 'corner' | 'cover';
  bgImageUrl?: string;
  titleColor?: string;
  bgFrom: string; bgTo: string; targetType: SpotlightTargetType | 'meat_group' | 'fresh_group'; targetId: string; targetParentId: string; broken?: boolean;
}
export interface SlidingRow { id: string; enabled: boolean; order: number; screen: string; placement: string; seconds: number; cards: SlidingCard[]; layout?: 'wide' | 'tall'; frame?: boolean; frameFrom?: string; frameTo?: string; look?: 'spotlight' }
export declare const FRAME_FROM: string;
export declare const FRAME_TO: string;
export declare const STORY_ROW_ID: string;
export declare const STORY_PLACEMENT: string;
export declare const SPOTLIGHT_LOOK: 'spotlight';
export declare const SLIDING_PREFIX: string;
export declare const TALL_PREFIX: string;
export declare const TALL_MAX_ROWS: number;
export declare const TALL_MAX_CARDS: number;
export declare const MEAT_PAGES: ReadonlyArray<{ id: string; label: string }>;
export declare const FRESH_PAGES: ReadonlyArray<{ id: string; label: string }>;
export declare const SLIDING_ALL_SCREEN: string;
export declare const SLIDING_DEFAULT_SECONDS: number;
export declare const SLIDING_MAX_ROWS: number;
export declare const SLIDING_MAX_CARDS: number;
export declare const SLIDING_TITLE_MAX: number;
export declare const SLIDING_SUBTITLE_MAX: number;
export declare const SLIDING_BUTTON_MAX: number;
export declare const SLIDING_ALL_PLACEMENTS: ReadonlyArray<{ id: string; label: string }>;
export declare const SLIDING_TAB_PLACEMENTS: ReadonlyArray<{ id: string; label: string }>;
export declare function readSlidingBanners(copy?: Record<string, string> | null): SlidingRow[];
export declare function writeSlidingBannersToCopy(baseCopy: Record<string, unknown> | null | undefined, input: unknown): { copy: Record<string, string>; rows: SlidingRow[] };
