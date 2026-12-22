import { actionColors } from '../../theme/tokens';
import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
import { Pressable, View } from 'react-native';
import { CartArrowRight } from './CartArrowRight';
import { CartIcon } from './CartIcon';
import { CART_BAR_HEIGHT, CART_PILL_HEIGHT } from './layout';

interface Props {
  width: number;
  quantity: number;
  welcomeMessage?: string | null;
  onPress: () => void;
}
// Brand maroon cart button, floating at the right: cart icon (with the item
// count), "Cart" and an arrow. A welcome-delivery offer, when the customer
// has one, sits as a small line just above it.
const BRAND = actionColors.fill;

export function CartBarCard({ width, quantity, welcomeMessage, onPress }: Props) {
  useLanguageRender();
  return (
    <View style={{ width, maxWidth: '100%', height: CART_BAR_HEIGHT, alignItems: 'flex-end', justifyContent: 'flex-end' }} pointerEvents="box-none">
      {welcomeMessage && <View className="mb-1.5 rounded-full px-3 py-1" style={{ backgroundColor: '#FCEEF0' }}>
        <Text numberOfLines={1} className="font-semibold" style={{ color: BRAND, fontSize: 12, lineHeight: 16 }}>{welcomeMessage}</Text>
      </View>}
      <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.abf6792a6f13fff8", {value1: quantity, value2: quantity === 1 ? 'item' : 'items'}, "View cart, {value1} {value2}")}
        onPress={onPress} className="flex-row items-center gap-2 rounded-full px-5 active:opacity-90"
        style={{ height: CART_PILL_HEIGHT - 12, backgroundColor: BRAND }}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <CartIcon size={22} />
          {/* Item count bubble on the icon. */}
          <View className="absolute items-center justify-center rounded-full bg-white px-1" style={{ top: -7, right: -8, minWidth: 17, height: 17 }}>
            <Text className="text-[10.5px] font-bold" style={{ color: BRAND, lineHeight: 13 }}>{quantity > 99 ? '99+' : quantity}</Text>
          </View>
        </View>
        <Text className="ml-1 text-[16px] font-bold text-white">{translateUI("ui.6d2d59aed44f1efa", undefined, "Cart")}</Text>
        <CartArrowRight />
      </Pressable>
    </View>
  );
}
