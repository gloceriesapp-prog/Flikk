import { translateCopy,useLanguageRender } from '../../features/language/translate';
import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { Platform, Pressable, View } from 'react-native';
import { AppIcon } from '../AppIcon';
import { IconlyHome, IconlyStore, IconlyTimer, type IconlyIconProps } from '../icons/iconly';
import { IconlyDiscount } from '../icons/IconlyDiscount';
import { IconlyDelivery } from '../icons/IconlyDelivery';
import { NavCategoryIcon } from '../icons/NavCategoryIcon';
import type { NavTab } from './data';
import { LiveOrderDot } from './LiveOrderDot';

interface Props {
  tab: NavTab;
  isActive: boolean;
  onPress: () => void;
}

// Per-tab Iconly glyph from components/icons/iconly.tsx (outline when
// inactive, filled when active).
const ICON_BY_TAB: Record<string, React.ComponentType<IconlyIconProps>> = {
  home: IconlyHome,
  'pre-order': IconlyTimer,
  categories: NavCategoryIcon,
  'deal-zone': IconlyDiscount,
  orders: IconlyDelivery,
  store: IconlyStore,
};

// Every glyph is drawn in a 24-unit box but fills a different share of it
// (Home reaches ~21.5 units, Categories ~20.5, Store ~19.8, Pre-order ~19.5),
// so the same size would look uneven. Each is scaled so the visible drawing
// comes out the same, about 19 pt across.
const ICON_SIZE: Record<string, number> = { home: 21, categories: 22, 'deal-zone': 23, orders: 23, store: 22.8, 'pre-order': 23 };

// Filled icon colour of the selected tab (labels stay ink).
export const ACTIVE_ICON_COLOR = '#F81947';

export function BottomNavBarItem({ tab, isActive, onPress }: Props) {
  useLanguageRender();
  const CustomIcon = ICON_BY_TAB[tab.id];
  const color = isActive ? ACTIVE_ICON_COLOR : '#101C1099';
  const size = ICON_SIZE[tab.id] ?? 22;
  return (
    <Pressable onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: isActive }} className="min-w-0 flex-1 items-center px-0">
      {/* A soft active surface keeps selection clear without changing size.
          Android: a fixed real radius plus clipping, or the fill draws square. */}
      <View
        style={Platform.OS === 'android' ? { height: 56, maxWidth: '100%', borderRadius: 28, overflow: 'hidden', backgroundColor: isActive ? '#EDEDED' : 'transparent' } : undefined}
        className={`items-center justify-center gap-1 rounded-full h-[54px] w-full max-w-[72px] ${isActive
            ? 'bg-black/10'
            : 'bg-transparent'
          }`}
      >
        <View>
          {CustomIcon ? (
            <CustomIcon size={size} color={color} active={isActive} />
          ) : tab.icon ? (
            <AppIcon icon={tab.icon} size={size} color={color} strokeWidth={isActive ? 2.2 : 1.8} />
          ) : (
            <IconlyHome size={size} color={color} active={isActive} />
          )}
          {tab.id === 'orders' ? <LiveOrderDot viewing={isActive} /> : null}
        </View>

        <Text
          numberOfLines={1}
          className={`text-[11px] ${isActive ? 'font-bold text-ink' : 'font-medium text-ink/60'
            }`}
        >
          {translateCopy(tab.label)}
        </Text>
      </View>
    </Pressable>
  );
}
