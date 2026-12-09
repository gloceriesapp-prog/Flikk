import { PixelRatio, StyleSheet, type StyleProp, type ImageStyle } from 'react-native';

// Product and store uploads named "<id>-r.webp" also have 160px and 400px
// copies (packages/server-media/upload.cjs). Older photos have only the
// 800px original and keep using it.
const SIZED = /-r\.webp$/;
const WIDTHS = [160, 400] as const;
// Widest product card image (screens/home/products/horizontalProductLayout.ts),
// used when warming photos before their card has a size.
export const CARD_IMAGE_DP = 134;

// Smallest copy covering the view; a 10% upscale is not visible on a photo.
export function sizedImageUri(uri: string | undefined, widthDp: number | undefined, scale = PixelRatio.get()): string | undefined {
  if (!uri || !widthDp || !SIZED.test(uri)) return uri;
  const needed = widthDp * scale * 0.9;
  const width = WIDTHS.find(w => w >= needed);
  return width ? uri.replace(SIZED, `-r.w${width}.webp`) : uri;
}

export const cardImageUri = (uri: string) => sizedImageUri(uri, CARD_IMAGE_DP) ?? uri;

export function styleWidth(style: StyleProp<ImageStyle>): number | undefined {
  const width = StyleSheet.flatten(style)?.width;
  return typeof width === 'number' ? width : undefined;
}
