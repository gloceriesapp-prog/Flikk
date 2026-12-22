import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
// Keep the empty input's hint stable so iOS never shows clipped lines
// between animated phrases. The real input owns the accessibility label.
import { View } from 'react-native';
import { colors } from '../../../theme/tokens';

export function PurchaseSearchHint() {
  useLanguageRender();
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, justifyContent: 'center' }}
    >
      <Text
        numberOfLines={1}
        ellipsizeMode="tail"
        style={{ includeFontPadding: false, fontSize: 15, color: `${colors.ink}66` }}
      >
        {translateUI("ui.e2ed43c19957d74f", undefined, "Search by item or shop")}</Text>
    </View>
  );
}
