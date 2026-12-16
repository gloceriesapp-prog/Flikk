import { LocalizedText as Text } from "../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../features/language/translate";
import { View } from 'react-native';
import { APP_FONT } from '../theme/fonts';
import { PriceText } from './PriceText';
import { priceComparison, discountPercentLabel } from './priceComparison';

interface Props {
  price: number;
  originalPrice?: number;
  size?: number;
  showMrpLabel?: boolean;
  showDiscount?: boolean;
  onDark?: boolean;
  /** 'pill': the discount as a green "14% OFF" pill (product detail). */
  discountStyle?: 'text' | 'pill';
}

// Keep the current price at the shared price font and requested size.
// Secondary values may wrap; narrow cards must never shrink the entire row.
export function ProductPriceRow({ price, originalPrice, size = 18, showMrpLabel = false, showDiscount = true, onDark = false, discountStyle = 'text' }: Props) {
  useLanguageRender();
  const { mrp } = priceComparison(price, originalPrice);
  const discount = discountPercentLabel(price, originalPrice);
  const secondarySize = Math.round(size * 0.72);
  const secondaryColor = onDark ? '#FFFFFF99' : '#8A8F8B';
  const secondaryStyle = { fontSize: secondarySize, lineHeight: Math.ceil(secondarySize * 1.35), color: secondaryColor, includeFontPadding: false };
  return (
    <View accessible
      accessibilityLabel={translateUI("ui.d258c2aae99b981d", {value1: price, value2: mrp !== undefined ? `, MRP ₹${mrp}` : '', value3: showDiscount && discount ? `, ${discount}% off` : ''}, "₹{value1}{value2}{value3}")}
      style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 4, rowGap: 2 }}>
      <PriceText numberOfLines={1}
        style={{ fontSize: size, lineHeight: Math.ceil(size * 1.35), color: onDark ? '#FFFFFF' : '#101C10', includeFontPadding: false }}>
        ₹{price}
      </PriceText>
      {mrp !== undefined ? <View style={{ flexDirection: 'row', alignItems: 'baseline', columnGap: 3 }}>
        {showMrpLabel && <Text style={secondaryStyle}>{translateUI("ui.442f17856787a27b", undefined, "MRP")}</Text>}
        <PriceText numberOfLines={1} style={[secondaryStyle, { textDecorationLine: 'line-through' }]}>₹{mrp}</PriceText>
      </View> : null}
      {showDiscount && discount ? discountStyle === 'pill'
        ? <View style={{ alignSelf: 'center', marginLeft: 4, borderRadius: 8, backgroundColor: '#E3F5EA', paddingHorizontal: 8, paddingVertical: 3 }}>
          <Text numberOfLines={1} style={{ fontFamily: APP_FONT.bold, fontSize: secondarySize, lineHeight: Math.ceil(secondarySize * 1.3), color: '#2E9E5B', includeFontPadding: false }}>{translateUI('ui.discount_pill', { value1: discount }, '{value1}% OFF')}</Text>
        </View>
        : <Text numberOfLines={1} style={{ ...secondaryStyle, color: onDark ? '#8FE3B0' : '#00A650' }}>{discount}{translateUI("ui.5e0aa53f41a26fe8", undefined, "% off")}</Text> : null}
    </View>
  );
}
