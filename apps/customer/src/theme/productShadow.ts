// Contact shadow under product cut-outs. KEEP IN SYNC with the admin copy:
// apps/admin/src/lib/productShadow.ts (same numbers, same drawing), so the
// admin preview matches the app pixel for pixel.
//
// Drawing: a box the size of the image; behind the photo, one ellipse filled
// with a radial gradient (black, centreOpacity -> edgeOpacity), centred
// horizontally near the bottom. Static SVG only: no blur, no animation, no RN
// shadow/elevation (Android elevation ignores transparency and draws a box).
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
// Anything missing (older API, older cache) means no shadow.
export function showProductShadow(globalEnabled: boolean | undefined, product: { imageHasAlpha?: boolean; shadowEnabled?: boolean } | undefined): boolean {
  return globalEnabled === true && product?.imageHasAlpha === true && product?.shadowEnabled === true;
}
