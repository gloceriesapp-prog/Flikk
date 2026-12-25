import type { ComponentType } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import {
  IconlyCardReceive,
  IconlyTruck,
  type IconlyIconProps,
} from '../../../components/icons/iconly';
import { APP_FONT } from '../../../theme/fonts';

interface Props {
  onMyOrders: () => void;
  onRefunds: () => void;
}

const INK = '#1C1F26';

function QuickTile({
  icon: Icon,
  label,
  onPress,
}: {
  icon: ComponentType<IconlyIconProps>;
  label: string;
  onPress: () => void;
}) {
  useLanguageRender();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={styles.tile}
      className="active:bg-[#F7F7FA]"
    >
      <Icon size={23} color={INK} />
      <Text numberOfLines={1} style={styles.label}>
        {label}
      </Text>
    </Pressable>
  );
}

// Single Noon-style 2-column quick row: only essential order shortcuts
// (Support lives in the list below; Wishlist sits in My Account like Favourites).
export function ProfileActionsBento({ onMyOrders, onRefunds }: Props) {
  useLanguageRender();
  return (
    <View style={styles.row}>
      <QuickTile
        icon={IconlyTruck}
        label={translateUI('ui.00db793f2b8cff97', undefined, 'My Orders')}
        onPress={onMyOrders}
      />
      <QuickTile
        icon={IconlyCardReceive}
        label={translateUI('ui.a6cf7e546103d288', undefined, 'My Refunds')}
        onPress={onRefunds}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  tile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    paddingVertical: 24,
    paddingHorizontal: 12,
  },
  label: {
    fontFamily: APP_FONT.semibold,
    fontSize: 14.5,
    lineHeight: 19,
    color: INK,
    includeFontPadding: false,
  },
});
