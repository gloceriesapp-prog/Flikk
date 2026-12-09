import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
// Chicken cut size picker (Product.cutOptions). Same price for every cut;
// the choice is part of the cart line (cartLineId) and reaches the store on
// order_items.cut_size. bulkMinKg explains bulk orders before the customer
// adds that much.

import { Pressable, View } from 'react-native';
import { CUT_SIZES, CUT_SIZE_LABEL, type CutSize } from '../../store/cartIdentity';

const CUT_HINT: Record<CutSize, string> = { small: 'Curry cut', medium: 'Regular', large: 'Fry / biryani' };

interface Props {
  selected?: CutSize;
  onSelect: (cut: CutSize) => void;
  bulkMinKg?: number;
  compact?: boolean;
  horizontal?: boolean;
}

export function ProductCutOptions({ selected, onSelect, bulkMinKg, compact = false, horizontal = !compact }: Props) {
  useLanguageRender();
  return (
    <View className={compact ? 'gap-1.5' : 'gap-2.5'}>
      <Text className={`${compact ? 'text-[11px]' : 'text-[13px]'} font-semibold text-ink/60`}>{translateUI("ui.17af1ea55733828e", undefined, "Cut size")} · Required</Text>
      <View className={horizontal ? 'flex-row gap-2' : 'gap-1'}>
        {CUT_SIZES.map((cut) => {
          const isSelected = cut === selected;
          return (
            <Pressable
              key={cut}
              accessibilityRole="radio"
              accessibilityLabel={CUT_SIZE_LABEL[cut]}
              accessibilityState={{ selected: isSelected }}
              onPress={() => onSelect(cut)}
              className={compact ? `${horizontal ? 'flex-1 ' : ''}justify-center rounded-lg border px-2 py-2` : 'flex-1 gap-0.5 rounded-[14px] border px-2 py-2.5'}
              style={{ minHeight: 44, borderColor: isSelected ? '#2457F5' : '#DADADA', backgroundColor: isSelected ? '#F3F6FF' : '#FFFFFF' }}
            >
              <Text className="text-center text-[13px] font-semibold text-ink" numberOfLines={1}>{compact ? cut[0]!.toUpperCase() + cut.slice(1) : CUT_SIZE_LABEL[cut]}</Text>
              {!compact && <Text className="text-center text-[11px] font-medium text-ink/50" numberOfLines={1}>{CUT_HINT[cut]}</Text>}
            </Pressable>
          );
        })}
      </View>
      {bulkMinKg ? (
        <Text className="text-[12px] font-medium leading-[17px] text-ink/60">
          {translateUI("ui.939775e64c6d874e", undefined, "Bulk orders welcome: ")}{bulkMinKg} {translateUI("ui.1acd7aff48ba4725", undefined, " kg or more is sent to the shop as a bulk order, and the shop confirms it before preparing.")}</Text>
      ) : null}
    </View>
  );
}
