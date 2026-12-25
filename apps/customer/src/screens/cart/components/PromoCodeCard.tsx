import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { Pressable, View } from 'react-native';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../components/AppIcon';
import { IconlyClose } from '../../../components/icons/IconlyClose';
import { IconlyDiscountTag } from '../../../components/icons/IconlyDiscountTag';
import { useCartStore, type AppliedPromo } from '../../../store/useCartStore';

interface Props {
  appliedPromo: AppliedPromo | null;
  quotedDiscount?: number;
  // The welcome offer saves more, so this bill does not use the coupon.
  replacedByWelcome?: boolean;
  onOpen: () => void;
}

export function PromoCodeCard({ appliedPromo, quotedDiscount, replacedByWelcome, onOpen }: Props) {
  useLanguageRender();
  const setAppliedPromo = useCartStore((state) => state.setAppliedPromo);
  return (
    <View className="rounded-2xl bg-white shadow-sm shadow-black/5">
      <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.2687ff7cb803a7b0", undefined, "View all coupons and offers")} onPress={onOpen}
        className="min-h-[60px] flex-row items-center gap-3 px-5 py-4">
        <IconlyDiscountTag size={24} color="#85878B" />
        <Text className="min-w-0 flex-1 text-[16px] font-semibold text-ink">{translateUI("ui.793e14764ed642a6", undefined, "Coupons & Offers")}</Text>
        <View className="flex-row items-center gap-1">
          <Text className="text-[14px] font-semibold text-[#00864A]">{translateUI("ui.ff5573a6f2874c40", undefined, "View All")}</Text>
          <AppIcon icon={ArrowRight01Icon} size={18} color="#00864A" />
        </View>
      </Pressable>
      {appliedPromo && (
        <View className="mx-5 flex-row items-center gap-3 border-t border-[#F0F1F3] py-2">
          <Text className={`flex-1 text-[13px] leading-5 font-medium ${replacedByWelcome ? 'text-ink/65' : 'text-[#00864A]'}`}>
            {replacedByWelcome ? translateUI('welcomeOffer.cart.couponUnused', { code: appliedPromo.code }, '{code} not used on this order')
              : <>{appliedPromo.code} {translateUI("ui.95d608a322acc6a8", undefined, " applied · ₹")}{(quotedDiscount ?? appliedPromo.discountAmount).toFixed(2)} {translateUI("ui.ad00504fdddf2fd1", undefined, " saved")}</>}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.32c8e071fb8e25b0", undefined, "Remove promo code")} onPress={() => setAppliedPromo(null)}
            className="h-11 w-11 items-center justify-center">
            <IconlyClose size={18} color="#737579" />
          </Pressable>
        </View>
      )}
    </View>
  );
}
