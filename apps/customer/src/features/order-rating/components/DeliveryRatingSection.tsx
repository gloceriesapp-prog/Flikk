import { LocalizedText as Text } from "../../language/LocalizedText";
import { translateUI, useLanguageRender } from "../../language/translate";
import { useWindowDimensions, View } from 'react-native';
import { AppImage } from '../../../components/AppImage';
import { RatingStars } from './RatingStars';

export function DeliveryRatingSection({ riderName, rating, onRate }: { riderName: string; rating: number; onRate: (value: number) => void }) {
  useLanguageRender();
  const { width } = useWindowDimensions();
  const illustrationWidth = Math.min(128, Math.max(100, 100 + (width - 320) * 0.4));
  return (
    <View className="w-full flex-row items-center gap-3 border-b border-[#ECECEE] pb-6 pt-5">
      <View className="min-w-0 flex-1">
        <Text className="text-[17px] font-semibold leading-[23px] text-[#111111]">{translateUI("ui.29f2f1ed9d912f43", undefined, "How was your delivery?")}</Text>
        <Text className="mt-1.5 text-[13px] font-medium leading-[19px] text-[#737373]">{riderName.trim() ? translateUI("ui.86d67b7fbc35aa63", {value1: riderName.trim()}, "Delivered by {value1}") : translateUI("ui.1a22b9d024a1ead4", undefined, "Rate your delivery partner")}</Text>
        <View className="-ml-1.5 mt-3"><RatingStars label={translateUI("ui.b4af39d5b65a1484", undefined, "delivery")} value={rating} onChange={onRate} size={24} /></View>
        <Text className="mt-1 text-[12px] font-medium leading-[18px] text-[#737373]">{rating ? translateUI("ui.e131b9701801e023", {value1: rating}, "{value1} out of 5") : translateUI("ui.d1f30c4cade20c2a", undefined, "Tap a star")}</Text>
      </View>
      <AppImage source={require('../../../../assets/illustrations/delivery-rating-rider-blue.png')}
        style={{ width: illustrationWidth, height: illustrationWidth * 1.32 }} resizeMode="contain" accessible={false} />
    </View>
  );
}
