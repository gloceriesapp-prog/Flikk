import { LocalizedText as Text } from '../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../features/language/translate';
import { Pressable, View } from 'react-native';
import { ArrowUpRight01Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../AppIcon';
import { openLink } from '../../utils/openLink';

export const CALL_TO_ORDER_WIDTH = 72;
export const CALL_TO_ORDER_PHONE_URL = 'tel:+917975247012';

// Opens the native phone app; the customer confirms the call there.
export function CallToOrderNavButton({ height }: { height: number }) {
  useLanguageRender();
  return <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Call to order')}
    accessibilityHint="7975247012" onPress={() => openLink(CALL_TO_ORDER_PHONE_URL)}
    className="flex-row items-center justify-center gap-0.5 pl-1 active:opacity-85"
    style={{ width: CALL_TO_ORDER_WIDTH, height, borderTopLeftRadius: height / 2,
      borderBottomLeftRadius: height / 2, backgroundColor: '#FFD21C' }}>
    <View className="items-center">
      <Text className="text-[13px] font-semibold italic leading-[16px] text-[#344054]" numberOfLines={1}>{translateCopy('Call to')}</Text>
      <Text className="text-[13px] font-semibold italic leading-[16px] text-[#344054]" numberOfLines={1}>{translateCopy('order')}</Text>
    </View>
    <AppIcon icon={ArrowUpRight01Icon} size={13} color="#344054" strokeWidth={2.6} />
  </Pressable>;
}
