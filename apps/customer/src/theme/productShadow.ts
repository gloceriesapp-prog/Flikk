// Contact shadow under product cut-outs. KEEP IN SYNC with the admin copy:
// apps/admin/src/lib/productShadow.ts (same numbers, same drawing), so the
// admin preview matches the app pixel for pixel.
//
// Drawing: a box the size of the image; behind the photo, one ellipse filled
// with a radial gradient (black, centreOpacity -> edgeOpacity), centred
// on the photo's base line. Static SVG only: no blur, no animation, no RN
// shadow/elevation (Android elevation ignores transparency and draws a box).
export const productShadow = {
  widthRatio: 0.7, // ellipse width vs image width
  heightRatio: 0.11, // ellipse height vs image height
  baseLineRatio: 0.9, // ellipse centre: the line the product stands on
  centerOpacity: 0.18, // black at the centre
  edgeOpacity: 0, // fades to transparent
} as const;

// Cut-outs are square, with the product standing on the base line
// (packages/server-media/placeCutout.cjs). The app shows them whole ('contain')
// in boxes of any shape, so the ellipse follows the square photo as fitted in
// the box: centred on its base line, its top half behind the product, so the
// product touches its shadow with no gap.
export function productShadowEllipse(boxWidth: number, boxHeight: number) {
  const side = Math.min(boxWidth, boxHeight);
  const top = (boxHeight - side) / 2;
  return {
    cx: boxWidth / 2,
    cy: top + side * productShadow.baseLineRatio,
    rx: (side * productShadow.widthRatio) / 2,
    ry: (side * productShadow.heightRatio) / 2,
  };
}

// showShadow = master switch AND a real cut-out AND the product's own toggle.
// Anything missing (older API, older cache) means no shadow.
export function showProductShadow(globalEnabled: boolean | undefined, product: { imageHasAlpha?: boolean; shadowEnabled?: boolean } | undefined): boolean {
  return globalEnabled === true && product?.imageHasAlpha === true && product?.shadowEnabled === true;
}
