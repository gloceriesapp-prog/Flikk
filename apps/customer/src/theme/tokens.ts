// Source of truth: specs/00-foundation/design-system.md
// Copied (not npm-linked) into each of the 3 RN apps — see specs/00-foundation/repo-structure.md
// on why /packages/shared doesn't exist yet.

export const colors = {
  lime: '#A8D93A',
  limeDeep: '#7CB518',
  limeSoft: '#EEF7DC',
  ink: '#101C10',
  divider: '#E6E8EC',
  coral: '#FF6B4A',
  primary: '#155DFC',
  gold: '#FFD700',
  mist: '#F6FAF0',
  success: '#2E9E77',
  danger: '#D64545',
  whiteOG: '#f7f8f6',
  pink: '#FF69B4',
  blue: '#007BFF',
} as const;

// Shared action palette for Add, quantity, cart and payment controls.
export const actionColors = {
  fill: '#F81947',
  deep: '#D30F39',
  soft: '#FFF0F3',
  softPressed: '#FFE0E8',
  border: '#FFC3D1',
  muted: '#F5A2B4',
} as const;

// Existing cart/payment consumers share the same action colour source.
export const brandColors = {
  fill: actionColors.fill,
  deep: actionColors.deep,
  soft: actionColors.soft,
  softPressed: actionColors.softPressed,
  muted: actionColors.muted,
} as const;

// Dark cards on a light sheet (address details).
export const darkCard = {
  sheet: '#F1F2F5',
  card: '#14161C',
  field: '#22252E',
  border: '#343845',
  focus: '#FFFFFF',
  text: '#FFFFFF',
  label: '#A9AEBD',
  required: '#FF6B84',
} as const;

export const spacing = (multiplier: number) => multiplier * 4;

export const radius = {
  card: 16,
  button: 13,
} as const;

// Font: Figtree only — loaded in App.tsx (theme/fonts.ts) and applied to every
// Text globally by global.css. No system-font fallback token on purpose.

export const minTouchTarget = 44;
