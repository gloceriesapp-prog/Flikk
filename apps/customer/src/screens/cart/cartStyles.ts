import { StyleSheet } from 'react-native';
import { actionColors } from '../../theme/tokens';
import { APP_FONT } from '../../theme/fonts';

// One look for every checkout card: flat white, 16 radius, no border, on light grey.
export const CART_COLORS = {
  page: '#F4F5F9', card: '#FFFFFF', title: '#10141C', body: '#2B303A', muted: '#6B7078',
  line: '#ECEDF2', save: '#2E7D32', saveBand: '#C8EDC9', action: actionColors.fill,
} as const;

export const cartStyles = StyleSheet.create({
  card: { backgroundColor: CART_COLORS.card, borderRadius: 16, padding: 16 },
  title: { fontFamily: APP_FONT.bold, fontSize: 17, lineHeight: 23, color: CART_COLORS.title },
  // Underlined coloured text action ("Change", "View All").
  link: { fontFamily: APP_FONT.semibold, fontSize: 14, lineHeight: 20, color: CART_COLORS.action, textDecorationLine: 'underline' },
});
