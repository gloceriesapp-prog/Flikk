import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { View } from 'react-native';
import { TAG_HEIGHT, TAG_VALUE_BG, TAG_VALUE_TEXT } from '../layout';
import { tagParts } from '../tagParts';

const CURVE = 10;

// One green tab, flush with the top border, for the complete offer label.
export function CardTag({ label }: { label: string }) {
  useLanguageRender();
  const { lead, value } = tagParts(label);
  return (
    <View className="justify-center overflow-hidden px-2" style={{ height: TAG_HEIGHT, marginTop: -1, maxWidth: '92%', backgroundColor: TAG_VALUE_BG, borderBottomLeftRadius: CURVE, borderBottomRightRadius: CURVE }}>
      <Text numberOfLines={1} className="text-center text-[11px] font-bold" style={{ color: TAG_VALUE_TEXT, includeFontPadding: false }}>{lead ? translateUI("ui.4040b7c06c4e8773", {value1: lead, value2: value}, "{value1} {value2}") : value}</Text>
    </View>
  );
}
