// Contact shadow under product cut-outs. KEEP IN SYNC with the customer app
// copy: apps/customer/src/theme/productShadow.ts (same numbers, same drawing),
// so this preview matches the app pixel for pixel.
//
// Drawing: a box the size of the image; behind the photo, one ellipse filled
// with a radial gradient (black, centreOpacity -> edgeOpacity), centred
// horizontally near the bottom. Static SVG only: no blur, no animation.
export const productShadow = {
  widthRatio: 0.7, // ellipse width vs image width
  heightRatio: 0.11, // ellipse height vs image height
  bottomOffsetRatio: 0.02, // ellipse centre, above the image bottom
  centerOpacity: 0.18, // black at the centre
  edgeOpacity: 0, // fades to transparent
} as const;

export function productShadowEllipse(width: number, height: number) {
  return {
    cx: width / 2,
    cy: height * (1 - productShadow.bottomOffsetRatio),
    rx: (width * productShadow.widthRatio) / 2,
    ry: (height * productShadow.heightRatio) / 2,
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
