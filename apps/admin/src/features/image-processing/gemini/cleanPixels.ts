import { createWatermarkEngine, removeWatermarkFromImageDataSync } from '@pilio/gemini-watermark-remover/image-data';
import { GEMINI_MAX_PIXELS } from './types';
import { locateInsetLogo, repairLocatedLogo } from './locatedLogo';

// Conservative defaults: never force restoration on a random corner/logo.
export async function cleanGeminiPixels(input: ImageData) {
  if (input.width <= 0 || input.height <= 0 || input.width * input.height > GEMINI_MAX_PIXELS) {
    throw new Error('Gemini cleanup supports images up to 20 megapixels.');
  }
  const result = removeWatermarkFromImageDataSync(input, { adaptiveMode: 'auto', aggressiveLocatedFallback: false, locatedAggressiveRemoval: false });
  const residual = result.meta.detection?.residualVisibility;
  if (!result.meta.applied || result.meta.retryRecommended || residual?.visible) {
    const engine = await createWatermarkEngine();
    const template = await engine.getAlphaMap(96);
    const region = locateInsetLogo(input, template);
    if (region) {
      const repaired = repairLocatedLogo(input, region, template);
      if (repaired) return { ...repaired, repaired: true };
      throw new Error('The logo was located but could not be repaired cleanly. No photo was uploaded.');
    }
  }
  if (!result.meta.applied) return null;
  if (result.meta.retryRecommended || residual?.visible) {
    throw new Error('This watermark could not be removed cleanly. Try the original Gemini download or turn cleanup off.');
  }
  if (result.imageData.width !== input.width || result.imageData.height !== input.height || result.imageData.data.length !== input.data.length) {
    throw new Error('Gemini cleanup returned unexpected image dimensions.');
  }
  return result.imageData;
}
