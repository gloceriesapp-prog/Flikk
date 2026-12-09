// Shared Gilroy families and bundled assets. Typography sizes and layout
// remain with their existing styles; each weight uses its own real face.
export const APP_FONT = {
  regular: 'Gilroy-Regular',
  medium: 'Gilroy-Medium',
  semibold: 'Gilroy-SemiBold',
  bold: 'Gilroy-Bold',
  extrabold: 'Gilroy-ExtraBold',
} as const;

export const APP_FONT_FILES = {
  [APP_FONT.regular]: require('../../assets/fonts/Gilroy-Regular.ttf'),
  [APP_FONT.medium]: require('../../assets/fonts/Gilroy-Medium.ttf'),
  [APP_FONT.semibold]: require('../../assets/fonts/Gilroy-SemiBold.ttf'),
  [APP_FONT.bold]: require('../../assets/fonts/Gilroy-Bold.ttf'),
  [APP_FONT.extrabold]: require('../../assets/fonts/Gilroy-ExtraBold.ttf'),
} as const;
