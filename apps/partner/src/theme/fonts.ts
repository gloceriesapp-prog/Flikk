// Single source of truth for the app font — every font-family name used
// anywhere in this app, and the exact file map expo-font needs to load
// them, live here. Same copied-not-shared pattern as apps/customer/src/
// theme/fonts.ts (specs/00-foundation/repo-structure.md).
//
// Font is Figtree (SIL OFL, assets/fonts/Figtree-OFL.txt), the same static
// faces apps/customer ships. It replaced Gilroy, which has no licence for
// this use. Do not reintroduce Gilroy or the trial Aeonik faces.
//
// The exported symbol names (AEONIK, AEONIK_FONT_FILES) and the 8 weight
// keys are kept deliberately UNCHANGED so no call site, App.tsx useFonts,
// or global.css class churns. Five static faces are bundled; the lighter
// keys reuse Regular and black uses ExtraBold:
//   thin / air / light / regular -> Figtree-Regular
//   medium                        -> Figtree-Medium
//   semiBold                      -> Figtree-SemiBold
//   bold                          -> Figtree-Bold
//   black                         -> Figtree-ExtraBold

export const AEONIK = {
  thin: 'Figtree-Regular',
  air: 'Figtree-Regular',
  light: 'Figtree-Regular',
  regular: 'Figtree-Regular',
  medium: 'Figtree-Medium',
  semiBold: 'Figtree-SemiBold',
  bold: 'Figtree-Bold',
  black: 'Figtree-ExtraBold',
} as const;

export const AEONIK_FONT_FILES = {
  [AEONIK.regular]: require('../../assets/fonts/Figtree-Regular.ttf'),
  [AEONIK.medium]: require('../../assets/fonts/Figtree-Medium.ttf'),
  [AEONIK.semiBold]: require('../../assets/fonts/Figtree-SemiBold.ttf'),
  [AEONIK.bold]: require('../../assets/fonts/Figtree-Bold.ttf'),
  [AEONIK.black]: require('../../assets/fonts/Figtree-ExtraBold.ttf'),
} as const;
