'use strict';
// "Is this photo a cut-out?" An alpha channel alone is not enough: a
// re-encoded JPEG can carry one that is fully opaque. It counts only when some
// pixels are actually see-through. sharp is passed in (admin and backend each
// install their own copy). Any decode error means "no".
async function hasTransparency(sharp, bytes) {
  try {
    const image = sharp(bytes, { limitInputPixels: 20_000_000, animated: false });
    if (!(await image.metadata()).hasAlpha) return false;
    const { channels } = await image.stats();
    return (channels[3]?.min ?? 255) < 250;
  } catch {
    return false;
  }
}
module.exports = { hasTransparency };
