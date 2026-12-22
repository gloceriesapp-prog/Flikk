import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
import { Pressable, View } from 'react-native';
import { APP_FONT } from '../../theme/fonts';

export function PreorderQuantitySelector({ count, minimum, canIncrease, unit, onChange }: {
  count: number; minimum: number; canIncrease: boolean; unit: string; onChange: (count: number) => void;
}) {
  useLanguageRender();
  return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginHorizontal: 20, paddingTop: 12 }}>
    <View style={{ flex: 1 }}>
      <Text style={{ fontFamily: APP_FONT.semibold, fontSize: 14, color: '#101C10' }}>{translateUI("ui.da67b9cdbec00800", undefined, "How much do you need?")}</Text>
      <Text style={{ fontFamily: APP_FONT.medium, fontSize: 12, color: '#6B7280', marginTop: 3 }}>
        {count} × {unit} {translateUI("ui.0b5c594c8b08734a", undefined, " · minimum ")}{minimum}
      </Text>
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 12, backgroundColor: '#F3F6FF', borderWidth: 1, borderColor: '#D9E4FF' }}>
      <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.7df246e8f3140ba9", undefined, "Decrease pre-order quantity")} disabled={count <= minimum}
        onPress={() => onChange(count - 1)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: count <= minimum ? 0.35 : 1 }}>
        <Text style={{ fontSize: 24, color: '#1447E6' }}>−</Text>
      </Pressable>
      <Text accessibilityLiveRegion="polite" style={{ minWidth: 28, textAlign: 'center', fontFamily: APP_FONT.bold, fontSize: 16, color: '#1447E6' }}>{count}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.acbc66da7e4e4dcd", undefined, "Increase pre-order quantity")} disabled={!canIncrease}
        onPress={() => onChange(count + 1)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: canIncrease ? 1 : 0.35 }}>
        <Text style={{ fontSize: 24, color: '#1447E6' }}>+</Text>
      </Pressable>
    </View>
  </View>;
}
