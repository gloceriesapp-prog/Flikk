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

// Cut-outs are centred with the product standing on the base line
// (packages/server-media/placeCutout.cjs), and any shape. The app shows the
// photo whole ('contain'), centred in its box, so the ellipse follows the photo
// as fitted: centred on its base line, its top half behind the product, so the
// product touches its shadow with no gap. imageAspect = photo width / height
// (read when the photo loads); 1 until then.
export function productShadowEllipse(boxWidth: number, boxHeight: number, imageAspect = 1) {
  const aspect = imageAspect > 0 && Number.isFinite(imageAspect) ? imageAspect : 1;
  const fitsWidth = boxWidth / boxHeight <= aspect;
  const width = fitsWidth ? boxWidth : boxHeight * aspect;
  const height = fitsWidth ? boxWidth / aspect : boxHeight;
  const top = (boxHeight - height) / 2;
  return {
    cx: boxWidth / 2,
    cy: top + height * productShadow.baseLineRatio,
    rx: (width * productShadow.widthRatio) / 2,
    ry: (height * productShadow.heightRatio) / 2,
  };
}

// showShadow = master switch AND a real cut-out AND the product's own toggle.
// Anything missing (older API, older cache) means no shadow.
export function showProductShadow(globalEnabled: boolean | undefined, product: { imageHasAlpha?: boolean; shadowEnabled?: boolean } | undefined): boolean {
  return globalEnabled === true && product?.imageHasAlpha === true && product?.shadowEnabled === true;
}
