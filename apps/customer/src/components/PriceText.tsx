// Monetary numerals use the same explicit bold application face everywhere.
// Inline styles preserve the existing sizes and allow regional UI fonts to
// remain independent from prices.
import { Text, type TextProps } from 'react-native';
import { APP_FONT } from '../theme/fonts';

export function PriceText({ style, ...rest }: TextProps) {
  return <Text {...rest} style={[{ fontFamily: APP_FONT.bold }, style]} />;
}
