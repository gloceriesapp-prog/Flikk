import { cleanStarLogo } from './starLogo';
import { GEMINI_MAX_PIXELS } from './types';

/** The cleaned copy, or null when no Gemini star is found. The input is left as it was. */
export function cleanGeminiPixels(input: ImageData, wide = false) {
  if (input.width <= 0 || input.height <= 0 || input.width * input.height > GEMINI_MAX_PIXELS) {
    throw new Error('Gemini cleanup supports images up to 20 megapixels.');
  }
  return cleanStarLogo(input, wide)?.image ?? null;
}
