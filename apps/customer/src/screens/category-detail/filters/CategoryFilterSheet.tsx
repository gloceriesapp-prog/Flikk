import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { actionColors } from '../../../theme/tokens';
import { Modal, Pressable, ScrollView, Switch, View, useWindowDimensions } from 'react-native';
import { SORT_OPTIONS, DEFAULT_FILTERS, type BrandOption, type FilterPanel, type ProductFilters } from './productFilters';

interface Props {
  panel: FilterPanel | null;
  filters: ProductFilters;
  types: { id: string; label: string }[];
  brands: BrandOption[];
  onChange: (filters: ProductFilters) => void;
  onClose: () => void;
}

const TITLES: Record<FilterPanel, string> = { all: 'Product filters', sort: 'Sort by', type: 'Product type', brand: 'Brand' };

function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  useLanguageRender();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={onPress} className="min-h-12 flex-row items-center justify-between gap-3 px-5 py-3">
      <Text className={`flex-1 text-[15px] ${selected ? 'font-semibold text-[#F81947]' : 'text-ink'}`}>{label}</Text>
      <View className={`h-5 w-5 items-center justify-center rounded-full border ${selected ? 'border-[#F81947]' : 'border-gray-300'}`}>
        {selected && <View className="h-2.5 w-2.5 rounded-full bg-[#F81947]" />}
      </View>
    </Pressable>
  );
}

export function CategoryFilterSheet({ panel, filters, types, brands, onChange, onClose }: Props) {
  useLanguageRender();
  const { height } = useWindowDimensions();
  const show = (section: FilterPanel) => panel === 'all' || panel === section;
  return (
    <Modal visible={panel !== null} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/40">
        <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.ba87570b99da9071", undefined, "Close filters")} onPress={onClose} className="absolute inset-0" />
        <View accessibilityViewIsModal className="rounded-t-[28px] bg-white pb-safe" style={{ maxHeight: height * 0.8 }}>
          <View className="flex-row items-center justify-between gap-3 px-5 py-4">
            <Text accessibilityRole="header" className="text-[18px] font-bold text-ink">{panel ? TITLES[panel] : translateUI("ui.fab64e184d0f812b", undefined, "Product filters")}</Text>
            <Pressable accessibilityRole="button" onPress={() => onChange({ ...DEFAULT_FILTERS })} className="min-h-11 justify-center px-2"><Text className="text-[14px] font-semibold text-[#F81947]">{translateUI("ui.daee7606b339f3c3", undefined, "Reset")}</Text></Pressable>
          </View>
          <ScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false}>
            {show('sort') && <View className="pb-3">
              {panel === 'all' && <Text className="px-5 pb-2 font-semibold text-ink/60">{translateUI("ui.c9129025bd3ff652", undefined, "Sort by")}</Text>}
              {SORT_OPTIONS.map((option) => <Choice key={option.value} label={option.label} selected={filters.sort === option.value} onPress={() => onChange({ ...filters, sort: option.value })} />)}
            </View>}
            {show('type') && <View className="pb-3">
              {panel === 'all' && <Text className="px-5 pb-2 font-semibold text-ink/60">{translateUI("ui.baaddf70fb5d432b", undefined, "Type")}</Text>}
              <Choice label={translateUI("ui.f10988e79e8d9a49", undefined, "All types")} selected={!filters.type} onPress={() => onChange({ ...filters, type: '' })} />
              {types.map((type) => <Choice key={type.id} label={type.label} selected={filters.type === type.id} onPress={() => onChange({ ...filters, type: type.id })} />)}
              {types.length === 0 && <Text className="px-5 pb-3 text-[13px] leading-5 text-ink/55">{translateUI("ui.f6ec26ebce46930d", undefined, "Type details aren’t available for these products yet.")}</Text>}
            </View>}
            {show('brand') && <View className="pb-3">
              {panel === 'all' && <Text className="px-5 pb-2 font-semibold text-ink/60">{translateUI("ui.090ed4316f1d99fd", undefined, "Brand")}</Text>}
              <Choice label={translateUI("ui.28c0e12158d9f5cf", undefined, "All brands")} selected={!filters.brand} onPress={() => onChange({ ...filters, brand: '' })} />
              {brands.map((brand) => <Choice key={brand.id} label={brand.name} selected={filters.brand === brand.id} onPress={() => onChange({ ...filters, brand: brand.id })} />)}
              {brands.length === 0 && <Text className="px-5 pb-3 text-[13px] leading-5 text-ink/55">{translateUI("ui.2074e3ba07d2bd99", undefined, "Brand details aren’t available for these products yet.")}</Text>}
            </View>}
            {panel === 'all' && <View className="gap-2 px-5 pb-3">
              <View className="min-h-12 flex-row items-center justify-between"><Text className="text-[15px] text-ink">{translateUI("ui.9717ec5cb51c0088", undefined, "Vegetarian only")}</Text><Switch accessibilityLabel={translateUI("ui.9717ec5cb51c0088", undefined, "Vegetarian only")} value={filters.vegOnly} onValueChange={(vegOnly) => onChange({ ...filters, vegOnly })} trackColor={{ true: '#F81947' }} /></View>
              <View className="min-h-12 flex-row items-center justify-between"><Text className="text-[15px] text-ink">{translateUI("ui.1a41929b625d8702", undefined, "Offers only")}</Text><Switch accessibilityLabel={translateUI("ui.1a41929b625d8702", undefined, "Offers only")} value={filters.dealsOnly} onValueChange={(dealsOnly) => onChange({ ...filters, dealsOnly })} trackColor={{ true: '#F81947' }} /></View>
            </View>}
          </ScrollView>
          <Pressable accessibilityRole="button" onPress={onClose} style={{ backgroundColor: actionColors.fill }} className="mx-5 mb-4 mt-3 min-h-12 items-center justify-center rounded-2xl px-4"><Text className="text-[15px] font-semibold text-white">{translateUI("ui.3b8144a01dea484e", undefined, "Show products")}</Text></Pressable>
        </View>
      </View>
    </Modal>
  );
}
