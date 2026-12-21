import { type TextProps } from 'react-native';
import { PriceText } from './PriceText';
import { colors } from '../theme/tokens';

interface Props extends Omit<TextProps, 'children'> {
  amount: number | string;
  size?: number;
  color?: string;
  strike?: boolean;
  prefix?: string;
}

export function RupeePrice({
  amount,
  size = 14,
  color = colors.ink,
  strike,
  prefix,
  style,
  ...rest
}: Props) {
  const textStyle = {
    fontSize: size,
    lineHeight: Math.ceil(size * 1.15),
    color,
    includeFontPadding: false,
    flexShrink: 0,
  };

  // The font supplies the currency glyph, so its size, weight and baseline
  // follow the amount on both platforms and with accessibility text scaling.
  return (
    <PriceText
      {...rest}
      numberOfLines={1}
      style={[textStyle, strike && { textDecorationLine: 'line-through' }, style]}
    >
      {prefix}₹{amount}
    </PriceText>
  );
}
