export interface WaveBanner {
  enabled: boolean;
  imageUrl: string;
  width: number;
  height: number;
  placement: string;
}

export declare const WAVE_BANNER_PREFIX: string;
export declare const WAVE_MIN_WIDTH: number;
export declare const WAVE_MAX_HEIGHT_RATIO: number;
export declare function waveSizeError(width: number, height: number): string;
export declare function readWaveBanner(copy?: Record<string, string> | null): WaveBanner;
export declare function writeWaveBannerToCopy(baseCopy: Record<string, unknown> | null | undefined, input: unknown): { copy: Record<string, string>; banner: WaveBanner };
