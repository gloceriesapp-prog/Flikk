// Shadow under product cut-outs. KEEP IN SYNC with apps/customer/src/theme/productShadow.ts
// (same numbers, same drawing), so the admin preview matches the app.
//
// The shadow is the product's own silhouette, not a fixed ellipse, so it
// follows the shape the way a studio photo does: product photos are shot from
// above at an angle, so every bottom edge (each carrot, each ginger knob)
// casts its own shadow right under it. The cut-out is drawn again behind
// itself, tinted black and blurred, as two layers of that one blurred bitmap
// (the platform decodes it once):
//   cast    - lighter, offset down and right (light from the upper left)
//   contact - darker, barely offset: where each edge meets the floor
// Offsets are fractions of the photo's fitted size, so it scales with the box.
export const productShadow = {
  baseLineRatio: 0.9, // the line the product stands on (placeCutout.cjs)
  blurRatio: 0.03, // blur radius vs the photo's fitted width (capped 2..25)
  layers: [
    { name: 'cast', dx: 0.025, dy: 0.05, opacity: 0.24 },
    { name: 'contact', dx: 0.004, dy: 0.012, opacity: 0.28 },
  ],
} as const;

// The photo as fitted in its box ('contain', centred): cut-outs come in any
// shape. imageAspect = photo width / height (read when it loads); 1 until then.
export function fittedImage(boxWidth: number, boxHeight: number, imageAspect = 1) {
  const aspect = imageAspect > 0 && Number.isFinite(imageAspect) ? imageAspect : 1;
  const fitsWidth = boxWidth / boxHeight <= aspect;
  const width = fitsWidth ? boxWidth : boxHeight * aspect;
  const height = fitsWidth ? boxWidth / aspect : boxHeight;
  return { left: (boxWidth - width) / 2, top: (boxHeight - height) / 2, width, height };
}

// Where each shadow layer goes: the fitted photo, moved by its offset.
export function productShadowLayers(boxWidth: number, boxHeight: number, imageAspect = 1) {
  const image = fittedImage(boxWidth, boxHeight, imageAspect);
  const blurRadius = Math.min(25, Math.max(2, Math.round(image.width * productShadow.blurRatio)));
  const round = (n: number) => Math.round(n * 10) / 10;
  return {
    image, blurRadius,
    layers: productShadow.layers.map(layer => ({
      name: layer.name, opacity: layer.opacity, translateX: round(image.width * layer.dx), translateY: round(image.height * layer.dy),
    })),
  };
}

// showShadow = master switch AND a real cut-out AND the product's own toggle.
export function showProductShadow(globalEnabled: boolean | undefined, product: { imageHasAlpha?: boolean; shadowEnabled?: boolean } | undefined): boolean {
  return globalEnabled === true && product?.imageHasAlpha === true && product?.shadowEnabled === true;
}

// The app's real image boxes (dp = CSS px here), from the customer app:
// a product card tile on a 390-wide phone (horizontalProductCardWidth, 1:1.3)
// and the detail screen's square photo box (full width less 12 each side).
export const APP_IMAGE_SIZES = {
  card: { width: 104, height: 135 },
  detail: { width: 366, height: 366 },
} as const;
// Backgrounds the photo sits on in the app: the page, and the card tile.
export const APP_BACKGROUNDS = [
  { label: 'White', color: '#FFFFFF' },
  { label: 'Card tile', color: '#FAFAFA' },
] as const;
