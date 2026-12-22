// One bar button: icon over label. The lime-soft pill behind the active icon
// is drawn (and slid between tabs) by BottomNavBar, so this only sizes the
// icon slot to match it (ICON_PILL_*) and switches stroke/colour/weight.

import { Pressable, Text, View } from 'react-native';
import { colors } from '../../theme/tokens';
import type { NavTab } from './tabs';

export const ICON_PILL_W = 60;
export const ICON_PILL_H = 32;
export const ITEM_PAD_TOP = 2;

const MUTED = '#101C1080';

interface Props {
  tab: NavTab;
  isActive: boolean;
  onPress: () => void;
}

export function BottomNavBarItem({ tab, isActive, onPress }: Props) {
  const Icon = tab.icon;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive }}
      accessibilityLabel={tab.label}
      className="flex-1 items-center gap-1 pb-1"
      style={({ pressed }) => ({ paddingTop: ITEM_PAD_TOP, opacity: pressed ? 0.7 : 1 })}
    >
      <View className="items-center justify-center" style={{ width: ICON_PILL_W, height: ICON_PILL_H }}>
        <Icon size={22} color={isActive ? colors.ink : MUTED} strokeWidth={isActive ? 2.4 : 1.8} />
      </View>
      <Text
        className={`text-[11px] ${isActive ? 'font-bold' : 'font-medium'}`}
        style={{ color: isActive ? colors.ink : MUTED }}
      >
        {tab.label}
      </Text>
    </Pressable>
  );
}
