import { APP_FONT } from '../../../../../theme/fonts';

// Send's look: sunshine yellow on warm cream, with near-black ink and
// black pills for actions. Kept here so every Send section matches.
export const SEND = {
  yellow: '#FFD60A',
  yellowDeep: '#F5B400',
  sun: ['#FFE86B', '#FFD60A'] as const,
  cream: '#FFF6D2',
  creamDeep: '#FFEDA8',
  ink: '#1A1A1A',
  inkSoft: '#5C5440',
  muted: '#9A9078',
  card: '#FFFFFF',
  line: '#F1E6BC',
  font: APP_FONT,
} as const;

export const SEND_INSET = 16;
