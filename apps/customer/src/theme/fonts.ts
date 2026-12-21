// Shared Figtree families and bundled assets (SIL OFL,
// assets/fonts/Figtree-OFL.txt). Static faces, not the variable font:
// Android ignores the weight axis of a variable TTF loaded by family name.
// Typography sizes and layout remain with their existing styles; each weight
// uses its own real face.
export const APP_FONT = {
  regular: 'Figtree-Regular',
  medium: 'Figtree-Medium',
  semibold: 'Figtree-SemiBold',
  bold: 'Figtree-Bold',
  extrabold: 'Figtree-ExtraBold',
} as const;

export const APP_FONT_FILES = {
  [APP_FONT.regular]: require('../../assets/fonts/Figtree-Regular.ttf'),
  [APP_FONT.medium]: require('../../assets/fonts/Figtree-Medium.ttf'),
  [APP_FONT.semibold]: require('../../assets/fonts/Figtree-SemiBold.ttf'),
  [APP_FONT.bold]: require('../../assets/fonts/Figtree-Bold.ttf'),
  [APP_FONT.extrabold]: require('../../assets/fonts/Figtree-ExtraBold.ttf'),
} as const;

// Managed shelves share the released Figtree families with the rest of the app.
export const MANAGED_FONT = APP_FONT;
