import type { SpotlightTargetType } from './spotlightCards.js';

export interface WaveBanner {
  enabled: boolean;
  title: string;
  subtitle: string;
  buttonLabel: string;
  imageUrl: string;
  bgFrom: string;
  bgTo: string;
  placement: string;
  targetType: SpotlightTargetType;
  targetId: string;
  targetParentId: string;
}

export declare const WAVE_BANNER_PREFIX: string;
export declare const WAVE_TITLE_MAX: number;
export declare const WAVE_SUBTITLE_MAX: number;
export declare const WAVE_BUTTON_MAX: number;
export declare const WAVE_PLACEMENTS: readonly { id: string; label: string }[];
export declare function readWaveBanner(copy?: Record<string, string> | null): WaveBanner & { configured: boolean };
export declare function writeWaveBannerToCopy(baseCopy: Record<string, unknown> | null | undefined, input: unknown): { copy: Record<string, string>; banner: WaveBanner };
