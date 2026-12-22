import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../../features/language/translate';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { DISCOUNT_BG, DISCOUNT_TEXT, HERO_TAG_HEIGHT, TAG_BG, TAG_HEIGHT, TAG_TEXT, isDiscountTag } from '../layout';
import { tagParts } from '../tagParts';

// Hero: a curved blue cap across the top. Other cards: the lime tab hanging
// from the top edge, above the title.
const CURVE = 10;
export function CardTag({
  label,
  hero = false,
  width = 120,
}: {
  label: string;
  hero?: boolean;
  width?: number;
}) {
  useLanguageRender();
  const { lead, value } = tagParts(label);
  const caption = lead
    ? translateUI('ui.4040b7c06c4e8773', { value1: lead, value2: value }, '{value1} {value2}')
    : value;
  // Discounts in Deepa Yellow (black text); every other tag in brand maroon.
  const discount = isDiscountTag(label);
  const bg = discount ? DISCOUNT_BG : TAG_BG;
  const ink = discount ? DISCOUNT_TEXT : TAG_TEXT;
  if (!hero) {
    return (
      <View className="justify-center overflow-hidden px-2" style={{ height: TAG_HEIGHT, maxWidth: '92%', backgroundColor: bg, borderBottomLeftRadius: CURVE, borderBottomRightRadius: CURVE }}>
        <Text numberOfLines={1} className="text-center text-[11px] font-bold" style={{ color: ink, includeFontPadding: false }}>{caption}</Text>
      </View>
    );
  }
  return (
    <View
      className="w-full items-center justify-center px-2"
      style={{ height: hero ? HERO_TAG_HEIGHT : TAG_HEIGHT }}
    >
      {hero && (
        <Svg
          pointerEvents="none"
          width={width}
          height={HERO_TAG_HEIGHT}
          style={{ position: 'absolute', top: 0, left: 0 }}
        >
          <Path d={`M0 0H${width}V15Q${width / 2} 43 0 15Z`} fill={bg} />
        </Svg>
      )}
      <Text
        numberOfLines={1}
        className="text-center font-semibold"
        style={{
          fontSize: hero ? 11 : 10,
          color: ink,
          includeFontPadding: false,
        }}
      >
        {caption}
      </Text>
    </View>
  );
}
