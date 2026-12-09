import { LocalizedText as Text, LocalizedTextInput as TextInput } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { PAGE_TITLE_CLASS_NAME } from '../../../theme/typography';
import { colors } from '../../../theme/tokens';
import { useRef } from 'react';
import { Search01Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../components/AppIcon';
import { Pressable, ScrollView, View } from 'react-native';
import type { OrderStatusFilter } from './OrderFilterSheet';
import { PurchaseSearchBar } from './PurchaseSearchBar';
import { IconlyArrowLeft } from '../../../components/icons/iconly';

const TABS = [
  { status: 'all', get label() { return translateUI("ui.0e76960093379060", undefined, "History"); } },
  { status: 'on_the_way', get label() { return translateUI("ui.b63a305d73a35bc2", undefined, "On the way"); } },
  { status: 'delivered', get label() { return translateUI("ui.906115657390f367", undefined, "Delivered"); } },
  { status: 'cancelled', get label() { return translateUI("ui.d353a99eb4556847", undefined, "Cancelled"); } },
] as const;

interface Props {
  onBack: () => void;
  status: OrderStatusFilter;
  onSelectStatus: (status: OrderStatusFilter) => void;
  search: React.ComponentProps<typeof PurchaseSearchBar> | null;
}

export function PurchaseHistoryHeader({ onBack, status, onSelectStatus, search }: Props) {
  useLanguageRender();
  const searchInput = useRef<TextInput>(null);
  const selectedStatus = status === 'failed' ? 'all' : status;

  return (
    <View className="bg-white">
      <View className="flex-row items-center justify-between gap-2 px-3 pb-2 pt-2">
        <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.6aadac2f2b7a6b8e", undefined, "Go back")} onPress={onBack} hitSlop={8} className="h-11 w-11 items-center justify-center">
          <IconlyArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <Text accessibilityRole="header" className={`${PAGE_TITLE_CLASS_NAME} flex-1 text-ink/90`}>
          {translateUI("ui.cdb8eb4fc0b1c641", undefined, "Your Orders")}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={translateUI("ui.c05783568df303c3", undefined, "Search orders")}
          onPress={() => searchInput.current?.focus()}
          hitSlop={10}
          className="h-9 w-9 items-center justify-center"
        >
          <AppIcon icon={Search01Icon} size={22} color={colors.ink} />
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerClassName="gap-1 px-4 pt-1">
        {TABS.map(tab => {
          const selected = selectedStatus === tab.status;
          return (
            <Pressable
              key={tab.status}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => onSelectStatus(tab.status)}
              className={`min-h-[44px] justify-center border-b-2 px-2.5 ${selected ? 'border-primary' : 'border-transparent'}`}
            >
              <Text className={`text-[15px] leading-5 ${selected ? 'font-bold text-ink' : 'font-medium text-ink/70'}`}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {search && <View className="px-4 pb-3 pt-3"><PurchaseSearchBar {...search} inputRef={searchInput} /></View>}
    </View>
  );
}
